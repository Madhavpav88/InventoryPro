import re
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from app import db
from app.models import Product, ProductActivity

products_bp = Blueprint("products", __name__)

SKU_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,29}$")
PRODUCT_FIELDS = ("name", "sku", "category", "description", "price", "quantity", "min_stock")
REQUIRED_FIELDS = ("name", "sku", "category", "price", "quantity", "min_stock")
CATEGORIES = {
    "Accessories",
    "Electronics",
    "Furniture",
    "Networking",
    "Office Supplies",
    "Storage",
}


def product_data(product):
    return {
        "id": product.id,
        "name": product.name,
        "sku": product.sku,
        "category": product.category,
        "description": product.description or "",
        "price": float(product.price),
        "quantity": product.quantity,
        "min_stock": product.min_stock,
        "created_at": product.created_at.isoformat() if product.created_at else None,
        "updated_at": product.updated_at.isoformat() if product.updated_at else None,
    }


def record_activity(action, product_name):
    db.session.add(
        ProductActivity(
            user_id=int(get_jwt_identity()),
            type=action,
            text=f"{product_name} was {action}",
        )
    )


def validation_error(message, fields=None):
    body = {"message": message}
    if fields:
        body["errors"] = fields
    return jsonify(body), 400


def validate_product(data, creating):
    if not isinstance(data, dict):
        return None, {"body": "A JSON object is required."}

    if creating:
        missing = [key for key in REQUIRED_FIELDS if key not in data]
        if missing:
            return None, {key: "This field is required." for key in missing}

    if not creating and not any(key in data for key in PRODUCT_FIELDS):
        return None, {"body": "At least one product field must be provided."}

    values = {}
    errors = {}
    keys = REQUIRED_FIELDS if creating else PRODUCT_FIELDS

    for key in keys:
        if key not in data and not creating:
            continue
        value = data.get(key)

        if key == "name":
            if not isinstance(value, str) or not 2 <= len(value.strip()) <= 100:
                errors[key] = "Name must be between 2 and 100 characters."
            else:
                values[key] = value.strip()
        elif key == "sku":
            if not isinstance(value, str) or not SKU_PATTERN.fullmatch(value.strip()):
                errors[key] = "SKU must contain 1-30 letters, numbers, or hyphens."
            else:
                values[key] = value.strip().upper()
        elif key == "category":
            if not isinstance(value, str) or value not in CATEGORIES:
                errors[key] = "Select a supported product category."
            else:
                values[key] = value
        elif key == "description":
            if value is None:
                values[key] = ""
            elif not isinstance(value, str) or len(value) > 500:
                errors[key] = "Description must be at most 500 characters."
            else:
                values[key] = value
        elif key == "price":
            try:
                price = Decimal(str(value))
                if isinstance(value, bool) or not price.is_finite() or not Decimal("0.01") <= price <= Decimal("1000000"):
                    raise InvalidOperation
                if price != price.quantize(Decimal("0.01")):
                    raise InvalidOperation
                values[key] = price
            except (InvalidOperation, ValueError):
                errors[key] = "Price must be a number from 0.01 to 1,000,000 with at most two decimals."
        elif key in ("quantity", "min_stock"):
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                errors[key] = "This field must be a non-negative whole number."
            else:
                values[key] = value

    return (None, errors) if errors else (values, None)


def sku_in_use(sku, exclude_id=None):
    query = Product.query.filter(func.lower(Product.sku) == sku.lower())
    if exclude_id is not None:
        query = query.filter(Product.id != exclude_id)
    return query.first() is not None


@products_bp.route("/", methods=["GET"])
@jwt_required()
def get_products():
    products = Product.query.order_by(Product.id.desc()).all()
    return jsonify({"data": [product_data(product) for product in products]}), 200


@products_bp.route("/<int:product_id>", methods=["GET"])
@jwt_required()
def get_product(product_id):
    product = db.session.get(Product, product_id)
    if product is None:
        return jsonify({"message": "Product not found."}), 404
    return jsonify({"data": product_data(product)}), 200


@products_bp.route("/", methods=["POST"])
@jwt_required()
def add_product():
    data = request.get_json(silent=True)
    values, errors = validate_product(data, creating=True)
    if errors:
        return validation_error("Product validation failed.", errors)
    if "sku" in values and sku_in_use(values["sku"]):
        return jsonify({"message": "A product with this SKU already exists.", "errors": {"sku": "SKU is already in use."}}), 409

    product = Product(**values)
    db.session.add(product)
    record_activity("added", values["name"])
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        if sku_in_use(values["sku"]):
            return jsonify({"message": "A product with this SKU already exists.", "errors": {"sku": "SKU is already in use."}}), 409
        raise

    return jsonify({"data": product_data(product), "message": "Product added."}), 201


@products_bp.route("/<int:product_id>", methods=["PUT"])
@jwt_required()
def update_product(product_id):
    product = db.session.get(Product, product_id)
    if product is None:
        return jsonify({"message": "Product not found."}), 404

    data = request.get_json(silent=True)
    values, errors = validate_product(data, creating=False)
    if errors:
        return validation_error("Product validation failed.", errors)
    if "sku" in values and sku_in_use(values["sku"], exclude_id=product.id):
        return jsonify({"message": "A product with this SKU already exists.", "errors": {"sku": "SKU is already in use."}}), 409

    for key, value in values.items():
        setattr(product, key, value)
    record_activity("updated", product.name)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        if "sku" in values and sku_in_use(values["sku"], exclude_id=product.id):
            return jsonify({"message": "A product with this SKU already exists.", "errors": {"sku": "SKU is already in use."}}), 409
        raise

    return jsonify({"data": product_data(product), "message": "Product updated."}), 200


@products_bp.route("/<int:product_id>", methods=["DELETE"])
@jwt_required()
def delete_product(product_id):
    product = db.session.get(Product, product_id)
    if product is None:
        return jsonify({"message": "Product not found."}), 404

    record_activity("deleted", product.name)
    db.session.delete(product)
    db.session.commit()
    return jsonify({"data": None, "message": "Product deleted."}), 200

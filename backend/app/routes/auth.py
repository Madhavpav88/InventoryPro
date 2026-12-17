import re
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt, get_jwt_identity, jwt_required
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app import db
from app.models import RevokedToken, User

auth_bp = Blueprint("auth", __name__)
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PASSWORD_PATTERN = re.compile(r"^(?=.*[A-Za-z])(?=.*\d).{8,}$")


def user_data(user):
    return {
        "id": user.id,
        "name": user.username,
        "email": user.email,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def auth_data(user):
    return {
        "data": {
            "access_token": create_access_token(identity=str(user.id)),
            "user": user_data(user),
        }
    }


def current_user():
    try:
        user_id = int(get_jwt_identity())
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


@auth_bp.post("/signup")
def signup():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"message": "A JSON object is required."}), 400

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    errors = {}
    if not isinstance(name, str) or not 2 <= len(name.strip()) <= 60:
        errors["name"] = "Name must be between 2 and 60 characters."
    if not isinstance(email, str) or len(email.strip()) > 120 or not EMAIL_PATTERN.fullmatch(email.strip()):
        errors["email"] = "Enter a valid email address."
    if not isinstance(password, str) or len(password) > 128 or not PASSWORD_PATTERN.fullmatch(password):
        errors["password"] = "Password must contain 8-128 characters, a letter, and a number."
    if errors:
        return jsonify({"message": "Signup validation failed.", "errors": errors}), 400

    normalized_email = email.strip().lower()
    if User.query.filter(func.lower(User.email) == normalized_email).first():
        return jsonify({"message": "An account with this email already exists."}), 409

    user = User(
        username=name.strip(),
        email=normalized_email,
        password_hash=generate_password_hash(password),
    )
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"message": "An account with this email already exists."}), 409

    return jsonify(auth_data(user)), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"message": "A JSON object is required."}), 400

    email = data.get("email")
    password = data.get("password")
    if (
        not isinstance(email, str)
        or len(email.strip()) > 120
        or not EMAIL_PATTERN.fullmatch(email.strip())
        or not isinstance(password, str)
        or not password
    ):
        return jsonify({"message": "Email and password are required."}), 400

    user = User.query.filter(func.lower(User.email) == email.strip().lower()).first()
    if user is None or not check_password_hash(user.password_hash, password):
        return jsonify({"message": "Incorrect email or password."}), 401

    return jsonify(auth_data(user)), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    user = current_user()
    if user is None:
        return jsonify({"message": "The account for this token no longer exists."}), 401
    return jsonify({"data": user_data(user)}), 200


@auth_bp.put("/me")
@jwt_required()
def update_me():
    user = current_user()
    if user is None:
        return jsonify({"message": "The account for this token no longer exists."}), 401

    data = request.get_json(silent=True)
    name = data.get("name") if isinstance(data, dict) else None
    if not isinstance(name, str) or not 2 <= len(name.strip()) <= 60:
        return jsonify({
            "message": "Name must be between 2 and 60 characters.",
            "errors": {"name": "Enter a valid name."},
        }), 400

    user.username = name.strip()
    db.session.commit()
    return jsonify({"data": user_data(user), "message": "Profile updated."}), 200


@auth_bp.post("/logout")
@jwt_required()
def logout():
    claims = get_jwt()
    expiry = datetime.fromtimestamp(claims["exp"], timezone.utc).replace(tzinfo=None)
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    RevokedToken.query.filter(RevokedToken.expires_at < now).delete(synchronize_session=False)
    db.session.add(RevokedToken(jti=claims["jti"], expires_at=expiry))
    db.session.commit()
    return jsonify({"data": None, "message": "Logged out."}), 200
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from app.models import ProductActivity

activity_bp = Blueprint("activity", __name__)


@activity_bp.get("/")
@jwt_required()
def get_activity():
    events = ProductActivity.query.order_by(
        ProductActivity.created_at.desc(),
        ProductActivity.id.desc(),
    ).limit(30).all()
    return jsonify({
        "data": [
            {
                "id": event.id,
                "type": event.type,
                "text": event.text,
                "at": event.created_at.isoformat(),
            }
            for event in events
        ]
    }), 200

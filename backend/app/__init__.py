
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy.exc import SQLAlchemyError

from config import Config

db = SQLAlchemy()
jwt = JWTManager()


@jwt.token_in_blocklist_loader
def is_token_revoked(_jwt_header, jwt_payload):
    from app.models import RevokedToken

    return db.session.get(RevokedToken, jwt_payload["jti"]) is not None


@jwt.unauthorized_loader
def missing_token(_reason):
    from flask import jsonify

    return jsonify({"message": "Authentication is required."}), 401


@jwt.invalid_token_loader
def invalid_token(_reason):
    from flask import jsonify

    return jsonify({"message": "The access token is invalid."}), 401


@jwt.expired_token_loader
def expired_token(_jwt_header, _jwt_payload):
    from flask import jsonify

    return jsonify({"message": "The access token has expired."}), 401


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    CORS(
        app,
        resources={r"/api/*": {"origins": ["http://localhost:4200"]}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    )

    db.init_app(app)
    jwt.init_app(app)

    @app.errorhandler(SQLAlchemyError)
    def database_error(error):
        db.session.rollback()
        app.logger.error(
            "Database request failed: %s",
            error,
            exc_info=(type(error), error, error.__traceback__),
        )
        from flask import jsonify

        return jsonify({"message": "A database error occurred."}), 500

    from app.routes.activity import activity_bp
    from app.routes.auth import auth_bp
    from app.routes.products import products_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(products_bp, url_prefix="/api/products")
    app.register_blueprint(activity_bp, url_prefix="/api/activity")

    return app

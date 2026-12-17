
from app import create_app, db
from app.models import Product, ProductActivity, RevokedToken, User

app = create_app()

with app.app_context():
    db.create_all()
    print("Database tables are ready.")

if __name__ == "__main__":
    app.run(debug=True, port=5000)

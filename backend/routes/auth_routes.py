"""Authentication routes: Register, Login, and Current User profile."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from database import get_database
from models.user_model import (
    AuthTokenResponse,
    UserLoginRequest,
    UserPublic,
    UserRegisterRequest,
)
from utils.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def register_user(payload: UserRegisterRequest):
    """Register a new user in MongoDB and issue a JWT token."""
    db = get_database()
    email_lower = payload.email.lower().strip()
    username_clean = payload.username.strip()

    existing = await db["Users"].find_one(
        {"$or": [{"email": email_lower}, {"username": username_clean}]}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email or username already exists.",
        )

    now = datetime.now(timezone.utc)
    doc = {
        "username": username_clean,
        "email": email_lower,
        "password_hash": hash_password(payload.password),
        "created_at": now,
        "last_login": now,
    }
    res = await db["Users"].insert_one(doc)
    user_id = str(res.inserted_id)
    token = create_access_token(user_id=user_id, username=username_clean, email=email_lower)

    return AuthTokenResponse(
        access_token=token,
        user=UserPublic(
            id=user_id,
            username=username_clean,
            email=email_lower,
            created_at=now,
        ),
    )


@router.post("/login", response_model=AuthTokenResponse)
async def login_user(payload: UserLoginRequest):
    """Authenticate user credentials against MongoDB and issue JWT."""
    db = get_database()
    email_lower = payload.email.lower().strip()
    user_doc = await db["Users"].find_one({"email": email_lower})

    if not user_doc or not verify_password(payload.password, user_doc["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    now = datetime.now(timezone.utc)
    await db["Users"].update_one({"_id": user_doc["_id"]}, {"$set": {"last_login": now}})
    user_id = str(user_doc["_id"])
    token = create_access_token(
        user_id=user_id,
        username=user_doc["username"],
        email=user_doc["email"],
    )

    return AuthTokenResponse(
        access_token=token,
        user=UserPublic(
            id=user_id,
            username=user_doc["username"],
            email=user_doc["email"],
            created_at=user_doc["created_at"],
        ),
    )


@router.get("/me", response_model=UserPublic)
async def get_me(current_user: dict = Depends(get_current_user)):
    """Return currently authenticated user info."""
    db = get_database()
    from bson import ObjectId

    user_doc = await db["Users"].find_one({"_id": ObjectId(current_user["sub"])})
    if not user_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    return UserPublic(
        id=str(user_doc["_id"]),
        username=user_doc["username"],
        email=user_doc["email"],
        created_at=user_doc["created_at"],
    )

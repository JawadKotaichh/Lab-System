from beanie import PydanticObjectId
from pydantic import BaseModel, ConfigDict


class Account(BaseModel):
    """What the website may see of an account. Never add the password hash."""

    model_config = ConfigDict(from_attributes=True)

    user_id: PydanticObjectId
    username: str

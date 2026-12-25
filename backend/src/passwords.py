import asyncio

from passlib.context import CryptContext

_context = CryptContext(schemes=["bcrypt_sha256"], deprecated="auto")

# Hashing is slow on purpose. It runs in the background, two at a time,
# so the other pages keep working while people sign in.
_turns = asyncio.Semaphore(2)


async def hash_password(password: str) -> str:
    async with _turns:
        return await asyncio.to_thread(_context.hash, password)


async def verify_password(password: str, password_hash: str) -> bool:
    async with _turns:
        return await asyncio.to_thread(_context.verify, password, password_hash)

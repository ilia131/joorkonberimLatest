"""Argon2id hashing using both Ubuntu's packaged and current argon2-cffi."""
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHash


class PasswordService:
    def __init__(self):
        self._hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)

    def hash(self, password: str) -> str:
        return self._hasher.hash(password)

    def verify(self, password: str, encoded_hash: str) -> bool:
        try:
            return self._hasher.verify(encoded_hash, password)
        except (VerificationError, InvalidHash):
            return False

"""TradeGuard Python SDK: deterministic pre-trade checks for agents.

Standard library only. Python 3.9+.

    from tradeguard import TradeGuardClient, Denied

    client = TradeGuardClient(base_url="http://localhost:8080", api_key=os.environ["TRADEGUARD_API_KEY"])
    decision = client.check_trade(symbol="AAPL", quantity=100, price=150, trader="trader1")
    if not decision.allowed:
        print(decision.reason_code, decision.message)
"""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass
from typing import Any, Dict, Mapping, Optional

__all__ = [
    "TradeGuardClient",
    "Decision",
    "Authorization",
    "TradeGuardError",
    "Unauthorized",
    "Forbidden",
    "QuotaExceeded",
    "RateLimited",
    "Denied",
]


class TradeGuardError(RuntimeError):
    """Base error for transport and API failures."""


class Unauthorized(TradeGuardError):
    """Missing, invalid or revoked API key."""


class Forbidden(TradeGuardError):
    """The key lacks the required scope."""


class QuotaExceeded(TradeGuardError):
    """Monthly decision quota exhausted."""


class RateLimited(TradeGuardError):
    """Too many requests, not a quota exhaustion."""

    def __init__(self, message: str, retry_after: Optional[float] = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


class Denied(TradeGuardError):
    """Convenience exception raised by require_allowed()."""

    def __init__(self, decision: "Decision") -> None:
        super().__init__(f"{decision.reason_code}: {decision.message}")
        self.decision = decision


@dataclass(frozen=True)
class Decision:
    decision_id: str
    decision: str
    would_deny: bool
    shadow: bool
    reason_code: Optional[str]
    message: Optional[str]
    policy_version: Optional[int]
    notional: Optional[float]
    quota_remaining: int

    @property
    def allowed(self) -> bool:
        return self.decision == "ALLOW"

    def require_allowed(self) -> "Decision":
        if not self.allowed:
            raise Denied(self)
        return self


@dataclass(frozen=True)
class Authorization:
    decision_id: str
    action: str
    outcome: str
    allowed: bool
    review_required: bool
    reason_code: Optional[str]
    message: Optional[str]
    policy_version: Optional[int]
    amount: Optional[float]
    currency: Optional[str]
    evidence_hash: str
    evidence_ref: str
    approval_id: Optional[int]
    quota_remaining: int
    agent_id: Optional[str]

    def require_allowed(self) -> "Authorization":
        if not self.allowed:
            raise Denied(self)  # type: ignore[arg-type]
        return self


class TradeGuardClient:
    def __init__(self, base_url: str, api_key: str, timeout: float = 5.0) -> None:
        if not api_key.startswith("tg_live_"):
            raise ValueError("api_key must look like tg_live_...")
        parsed = urllib.parse.urlparse(base_url)
        if parsed.scheme not in ("http", "https"):
            raise ValueError("base_url must use http or https")
        if parsed.scheme == "http" and parsed.hostname not in ("localhost", "127.0.0.1", "::1"):
            raise ValueError("TradeGuard requires HTTPS; plain HTTP is only allowed on localhost")
        self._base = base_url.rstrip("/")
        self._key = api_key
        self._timeout = timeout

    def check_trade(
        self,
        *,
        symbol: str,
        quantity: float,
        price: float,
        trader: str,
        side: str = "BUY",
        context: Optional[Mapping[str, Any]] = None,
        idempotency_key: Optional[str] = None,
    ) -> Decision:
        payload = {
            "symbol": symbol.upper(),
            "side": side,
            "quantity": quantity,
            "price": price,
            "trader": trader,
            "context": dict(context or {}),
        }
        headers = {"Idempotency-Key": idempotency_key} if idempotency_key else None
        body = self._request("POST", "/v1/decisions", payload, headers)
        return Decision(
            decision_id=body["decisionId"],
            decision=body["decision"],
            would_deny=body.get("wouldDeny", False),
            shadow=body.get("shadow", False),
            reason_code=body.get("reasonCode"),
            message=body.get("message"),
            policy_version=body.get("policyVersion"),
            notional=float(body["notional"]) if body.get("notional") is not None else None,
            quota_remaining=int(body.get("quotaRemaining", 0)),
        )

    def authorize(
        self,
        *,
        action: str,
        agent_id: Optional[str] = None,
        amount: Optional[float] = None,
        currency: Optional[str] = None,
        counterparty: Optional[str] = None,
        symbol: Optional[str] = None,
        side: str = "BUY",
        quantity: Optional[float] = None,
        price: Optional[float] = None,
        trader: Optional[str] = None,
        context: Optional[Mapping[str, Any]] = None,
        idempotency_key: Optional[str] = None,
        approval_id: Optional[int] = None,
    ) -> Authorization:
        payload: Dict[str, Any] = {
            "action": action.upper(),
            "agentId": agent_id,
            "amount": amount,
            "currency": currency.upper() if currency else None,
            "counterparty": counterparty,
            "symbol": symbol.upper() if symbol else None,
            "side": side,
            "quantity": quantity,
            "price": price,
            "trader": trader or agent_id,
            "context": dict(context or {}),
            "approvalId": approval_id,
        }
        payload = {key: value for key, value in payload.items() if value is not None}
        headers = {"Idempotency-Key": idempotency_key} if idempotency_key else None
        body = self._request("POST", "/v1/authorize", payload, headers)
        return Authorization(
            decision_id=body["decisionId"],
            action=body["action"],
            outcome=body["outcome"],
            allowed=bool(body["allowed"]),
            review_required=bool(body.get("reviewRequired", False)),
            reason_code=body.get("reasonCode"),
            message=body.get("message"),
            policy_version=body.get("policyVersion"),
            amount=float(body["amount"]) if body.get("amount") is not None else None,
            currency=body.get("currency"),
            evidence_hash=body.get("evidenceHash", ""),
            evidence_ref=body.get("evidenceRef", ""),
            approval_id=body.get("approvalId"),
            quota_remaining=int(body.get("quotaRemaining", 0)),
            agent_id=body.get("agentId"),
        )

    def get_decision(self, decision_id: str) -> Dict[str, Any]:
        return self._request("GET", f"/v1/decisions/{decision_id}")

    def usage(self) -> Dict[str, Any]:
        return self._request("GET", "/v1/tenant/usage")

    def new_idempotency_key(self) -> str:
        return str(uuid.uuid4())

    def _request(
        self,
        method: str,
        path: str,
        payload: Optional[Mapping[str, Any]] = None,
        extra_headers: Optional[Mapping[str, str]] = None,
    ) -> Dict[str, Any]:
        data = json.dumps(payload).encode() if payload is not None else None
        headers = {"Content-Type": "application/json", "X-API-Key": self._key}
        headers.update(extra_headers or {})
        request = urllib.request.Request(self._base + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                return json.loads(response.read() or b"{}")
        except urllib.error.HTTPError as error:
            raw = error.read().decode("utf-8", "replace")
            try:
                body = json.loads(raw) if raw else {}
            except ValueError:
                body = {}
            details = body.get("details")
            if isinstance(details, list) and details:
                message = str(details[0])
            else:
                message = str(body.get("message") or body.get("error") or raw)
            if error.code == 401:
                raise Unauthorized(message) from error
            if error.code == 403:
                raise Forbidden(message) from error
            if error.code == 429:
                combined = f"{body.get('code', '')} {body.get('error', '')} {message}".lower()
                if "quota" in combined:
                    raise QuotaExceeded(message) from error
                retry = error.headers.get("Retry-After") if error.headers else None
                raise RateLimited(message, retry_after=float(retry) if retry else None) from error
            raise TradeGuardError(f"HTTP {error.code}: {message}") from error
        except urllib.error.URLError as error:
            raise TradeGuardError(f"Cannot reach TradeGuard: {error.reason}") from error

import requests

from django.conf import settings
from requests.auth import HTTPBasicAuth


class MpesaError(Exception):
    """Raised when a Daraja request fails."""

class MpesaRejectedError(MpesaError):
    """Raised when Daraja explicitly rejects a B2C request."""


def get_base_url():
    if settings.MPESA_ENV == "sandbox":
        return "https://sandbox.safaricom.co.ke"

    if settings.MPESA_ENV == "production":
        return "https://api.safaricom.co.ke"

    raise MpesaError("Invalid M-Pesa environment configuration.")


def get_access_token():
    """
    Obtain an OAuth access token from Safaricom Daraja.
    """

    if not settings.MPESA_CONSUMER_KEY:
        raise MpesaError("M-Pesa consumer key is not configured.")

    if not settings.MPESA_CONSUMER_SECRET:
        raise MpesaError("M-Pesa consumer secret is not configured.")

    url = (
        f"{get_base_url()}"
        "/oauth/v1/generate"
        "?grant_type=client_credentials"
    )

    try:
        response = requests.get(
            url,
            auth=HTTPBasicAuth(
                settings.MPESA_CONSUMER_KEY,
                settings.MPESA_CONSUMER_SECRET,
            ),
            timeout=30,
        )

        response.raise_for_status()
        data = response.json()

    except requests.RequestException as exc:
        raise MpesaError(
            "Unable to connect to the Daraja authentication service."
        ) from exc

    except ValueError as exc:
        raise MpesaError(
            "Daraja returned an invalid authentication response."
        ) from exc

    access_token = data.get("access_token")

    if not access_token:
        raise MpesaError(
            "Daraja did not return an access token."
        )

    return access_token


def submit_b2c_payment(
    *,
    phone,
    amount,
    originator_conversation_id,
    remarks,
):
    """
    Submit a B2C payment request.

    This function only submits the request.
    The actual payment outcome is confirmed by the ResultURL callback.
    """

    required_settings = [
        settings.MPESA_SHORTCODE,
        settings.MPESA_INITIATOR_NAME,
        settings.MPESA_SECURITY_CREDENTIAL,
        settings.MPESA_RESULT_URL,
        settings.MPESA_TIMEOUT_URL,
    ]

    if not all(required_settings):
        raise MpesaError(
            "Some M-Pesa B2C settings are missing."
        )

    if not str(amount).isdigit() or int(amount) <= 0:
        raise MpesaError(
            "M-Pesa B2C amount must be a positive whole number."
        )

    if not originator_conversation_id:
        raise MpesaError(
            "A transaction reference is required."
        )

    token = get_access_token()

    url = (
        f"{get_base_url()}"
        "/mpesa/b2c/v3/paymentrequest"
    )

    payload = {
        "OriginatorConversationID": originator_conversation_id,
        "InitiatorName": settings.MPESA_INITIATOR_NAME,
        "SecurityCredential": settings.MPESA_SECURITY_CREDENTIAL,
        "CommandID": settings.MPESA_B2C_COMMAND_ID,
        "Amount": int(amount),
        "PartyA": settings.MPESA_SHORTCODE,
        "PartyB": phone,
        "Remarks": remarks[:100],
        "QueueTimeOutURL": settings.MPESA_TIMEOUT_URL,
        "ResultURL": settings.MPESA_RESULT_URL,
        "Occasion": "SITE MANAGER PAYROLL",
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            timeout=30,
        )

        response.raise_for_status()
        data = response.json()

    except requests.Timeout as exc:
        raise MpesaError(
            "The Daraja request timed out. Its outcome is uncertain. "
            "Do not retry until the transaction has been checked."
        ) from exc

    except requests.RequestException as exc:
        raise MpesaError(
            "Unable to submit the B2C payment request to Daraja."
        ) from exc

    except ValueError as exc:
        raise MpesaError(
            "Daraja returned an invalid payment response."
        ) from exc

    response_code = str(data.get("ResponseCode", ""))

    if response_code != "0":
        description = data.get(
            "ResponseDescription",
            "Daraja rejected the payment request.",
        )

        raise MpesaRejectedError(description)

    return data

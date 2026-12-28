"""Building facade requests from extract rows, through the code mapping (etl-design section 3)."""

from daily_extract.payloads import CodeMapping, financial_account_record, person_request

MAPPING = CodeMapping(
    {
        "province": {"HCM": "HO_CHI_MINH"},
        "product_type": {"VAY": "LOAN", "THE": "CARD"},
        "status": {"HD": "ACTIVE", "DONG": "CLOSED"},
    }
)


def customer(**cells):
    row = {
        "customer_id": "CIF-1",
        "full_name": "Nguyễn Văn An",
        "phone": "0912345678",
        "national_id": "001090001234",
        "email": "an@example.com",
        "date_of_birth": "1990-01-02",
        "province": "HA_NOI",
    }
    return row | cells


def account(**cells):
    row = {
        "account_no": "LN-1",
        "customer_id": "CIF-1",
        "product_type": "LOAN",
        "product_name": "Vay tiêu dùng",
        "status": "ACTIVE",
        "limit_or_principal": "50000000",
        "outstanding_balance": "32500000",
        "next_due_date": "2026-12-15",
        "days_past_due": "0",
        "last_payment_date": "2026-11-15",
        "last_payment_amount": "2450000",
        "opened_date": "2025-06-01",
    }
    return row | cells


class TestPersonRequest:
    def test_maps_every_column_to_the_facade_field(self):
        assert person_request(customer(), MAPPING) == (
            "CIF-1",
            {
                "fullName": "Nguyễn Văn An",
                "phone": "0912345678",
                "nationalId": "001090001234",
                "email": "an@example.com",
                "dateOfBirth": "1990-01-02",
                "province": "HA_NOI",
            },
        )

    def test_leaves_empty_cells_out_so_the_crm_keeps_its_value(self):
        _, body = person_request(customer(national_id="", email=" ", date_of_birth="", province=""), MAPPING)

        assert body == {"fullName": "Nguyễn Văn An", "phone": "0912345678"}

    def test_translates_source_codes_and_passes_unknown_codes_through(self):
        assert person_request(customer(province="HCM"), MAPPING)[1]["province"] == "HO_CHI_MINH"
        assert person_request(customer(province="SAIGON"), MAPPING)[1]["province"] == "SAIGON"


class TestAccountRecord:
    def test_maps_every_column_with_whole_numbers(self):
        assert financial_account_record(account(), MAPPING) == {
            "accountNo": "LN-1",
            "holderExternalId": "CIF-1",
            "productType": "LOAN",
            "productName": "Vay tiêu dùng",
            "status": "ACTIVE",
            "limitOrPrincipal": 50_000_000,
            "outstandingBalance": 32_500_000,
            "nextDueDate": "2026-12-15",
            "daysPastDue": 0,
            "lastPaymentDate": "2026-11-15",
            "lastPaymentAmount": 2_450_000,
            "openedDate": "2025-06-01",
        }

    def test_translates_product_and_status_codes(self):
        record = financial_account_record(account(product_type="THE", status="DONG"), MAPPING)

        assert (record["productType"], record["status"]) == ("CARD", "CLOSED")

    def test_sends_a_number_it_cannot_read_as_is_for_the_facade_to_reject(self):
        record = financial_account_record(account(outstanding_balance="-5", limit_or_principal="12,5"), MAPPING)

        assert record["outstandingBalance"] == -5
        assert record["limitOrPrincipal"] == "12,5"

    def test_leaves_empty_cells_out(self):
        record = financial_account_record(account(next_due_date="", last_payment_date="", last_payment_amount=""), MAPPING)

        assert "nextDueDate" not in record and "lastPaymentDate" not in record and "lastPaymentAmount" not in record

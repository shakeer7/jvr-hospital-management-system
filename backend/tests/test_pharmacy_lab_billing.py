from datetime import date, timedelta

def get_admin_token(client):
    res = client.post("/api/auth/login", json={"username": "test_admin", "password": "SecurePassword123!"})
    return res.json()["access_token"]

def test_pharmacy_stock_and_dispense(client):
    token = get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create Medicine
    med_res = client.post("/api/pharmacy/medicines", json={
        "brand_name": "Amoxicillin 500",
        "generic_name": "Amoxicillin",
        "dosage_form": "Capsule",
        "strength": "500mg",
        "reorder_threshold": 30
    }, headers=headers)
    assert med_res.status_code == 200
    med = med_res.json()

    # 2. Add Valid Batch
    future_date = str(date.today() + timedelta(days=180))
    batch_res = client.post("/api/pharmacy/batches", json={
        "medicine_id": med["id"],
        "batch_number": "AMX-2026-01",
        "expiry_date": future_date,
        "cost_price": 5.0,
        "mrp": 10.0,
        "quantity_received": 100
    }, headers=headers)
    assert batch_res.status_code == 200
    batch_id = batch_res.json()["batch_id"]

    # 3. Dispense from Valid Batch
    dispense_res = client.post("/api/pharmacy/dispense", json={
        "batch_id": batch_id,
        "quantity": 15
    }, headers=headers)
    assert dispense_res.status_code == 200
    assert dispense_res.json()["remaining_quantity"] == 85

    # 4. Add Expired Batch
    past_date = str(date.today() - timedelta(days=10))
    exp_batch_res = client.post("/api/pharmacy/batches", json={
        "medicine_id": med["id"],
        "batch_number": "AMX-EXPIRED-99",
        "expiry_date": past_date,
        "cost_price": 4.0,
        "mrp": 8.0,
        "quantity_received": 50
    }, headers=headers)
    assert exp_batch_res.status_code == 200
    exp_batch_id = exp_batch_res.json()["batch_id"]

    # 5. SAFETY TEST: Dispensing from Expired Batch must be blocked (400 Bad Request)
    fail_dispense = client.post("/api/pharmacy/dispense", json={
        "batch_id": exp_batch_id,
        "quantity": 5
    }, headers=headers)
    assert fail_dispense.status_code == 400
    assert "expired" in fail_dispense.json()["detail"].lower()

def test_billing_and_payment_flow(client):
    token = get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Register patient
    p = client.post("/api/patients", json={
        "first_name": "Anil",
        "last_name": "Verma",
        "gender": "Male",
        "age_years": 50,
        "phone": "9988776655"
    }, headers=headers).json()

    # Create Invoice with Discount
    invoice_payload = {
        "patient_id": p["id"],
        "discount_amount": 50.0,
        "discount_reason": "Director Approval",
        "tax_amount": 0.0,
        "items": [
            {"item_type": "SERVICE", "item_description": "Specialist Consultation", "unit_price": 500.0, "quantity": 1},
            {"item_type": "SERVICE", "item_description": "Registration Card", "unit_price": 50.0, "quantity": 1}
        ]
    }
    # Total: 550 - 50 = 500
    inv_res = client.post("/api/billing/invoices", json=invoice_payload, headers=headers)
    assert inv_res.status_code == 200
    inv = inv_res.json()
    assert inv["net_total"] == 500.0
    assert inv["status"] == "ISSUED"

    # Collect Partial Payment (₹300)
    pmt1_res = client.post("/api/billing/payments", json={
        "invoice_id": inv["invoice_id"],
        "amount_paid": 300.0,
        "payment_method": "UPI",
        "payment_reference": "UPI123456789"
    }, headers=headers)
    assert pmt1_res.status_code == 200
    assert pmt1_res.json()["balance_remaining"] == 200.0
    assert pmt1_res.json()["invoice_status"] == "PARTIALLY_PAID"

    # Collect Remaining Balance (₹200)
    pmt2_res = client.post("/api/billing/payments", json={
        "invoice_id": inv["invoice_id"],
        "amount_paid": 200.0,
        "payment_method": "CASH"
    }, headers=headers)
    assert pmt2_res.status_code == 200
    assert pmt2_res.json()["balance_remaining"] == 0.0
    assert pmt2_res.json()["invoice_status"] == "PAID"

from backend.app.models.bed import Bed, Ward

def get_admin_token(client):
    res = client.post("/api/auth/login", json={"username": "test_admin", "password": "SecurePassword123!"})
    return res.json()["access_token"]

def test_patient_registration_and_duplicate(client):
    token = get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Register Patient 1
    p1_data = {
        "first_name": "Ramesh",
        "last_name": "Kumar",
        "gender": "Male",
        "age_years": 45,
        "phone": "9876543210",
        "city": "Bengaluru"
    }
    p1_res = client.post("/api/patients", json=p1_data, headers=headers)
    assert p1_res.status_code == 200
    p1 = p1_res.json()
    assert p1["uhid"].startswith("JVR-")
    assert p1["first_name"] == "Ramesh"

    # 2. Duplicate Detection
    dup_res = client.post("/api/patients", json=p1_data, headers=headers)
    assert dup_res.status_code == 409  # Conflict: duplicate suspected

    # 3. Force Duplicate with query param
    force_res = client.post("/api/patients?force_duplicate=true", json=p1_data, headers=headers)
    assert force_res.status_code == 200
    assert force_res.json()["uhid"] != p1["uhid"]

def test_bed_assignment_and_conflict_prevention(client, db_session):
    token = get_admin_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Register two patients
    p1 = client.post("/api/patients", json={
        "first_name": "Sita",
        "last_name": "Devi",
        "gender": "Female",
        "age_years": 32,
        "phone": "9123456780"
    }, headers=headers).json()

    p2 = client.post("/api/patients", json={
        "first_name": "Gita",
        "last_name": "Rani",
        "gender": "Female",
        "age_years": 28,
        "phone": "9123456781"
    }, headers=headers).json()

    # Get an available bed
    ward = db_session.query(Ward).first()
    bed = db_session.query(Bed).filter(Bed.ward_id == ward.id, Bed.status == "AVAILABLE").first()
    assert bed is not None

    # 2. Admit Sita Devi to the bed
    adm1_res = client.post("/api/ipd/admit", json={
        "patient_id": p1["id"],
        "ward_id": ward.id,
        "bed_id": bed.id,
        "admission_notes": "Observation"
    }, headers=headers)
    assert adm1_res.status_code == 200
    adm1 = adm1_res.json()
    assert adm1["success"] is True

    # Refresh bed status
    db_session.refresh(bed)
    assert bed.status == "OCCUPIED"

    # 3. CONFLICT TEST: Attempt to admit Gita Rani to the SAME bed must be rejected (409 Conflict)
    adm2_res = client.post("/api/ipd/admit", json={
        "patient_id": p2["id"],
        "ward_id": ward.id,
        "bed_id": bed.id
    }, headers=headers)
    assert adm2_res.status_code == 409
    assert "not available" in adm2_res.json()["detail"]

    # 4. Discharge Sita Devi
    discharge_res = client.post(f"/api/ipd/admissions/{adm1['admission_id']}/discharge", json={
        "discharge_summary": "Patient recovered cleanly",
        "discharge_condition": "Stable"
    }, headers=headers)
    assert discharge_res.status_code == 200

    # Bed must now be AVAILABLE again
    db_session.refresh(bed)
    assert bed.status == "AVAILABLE"

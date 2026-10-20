from backend.app.models.user import User, Role

def test_health_check(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ["HEALTHY", "DEGRADED"]
    assert "database" in data
    assert "disk" in data

def test_setup_and_login_flow(client, db_session):
    # 1. Run Setup Wizard
    setup_payload = {
        "profile": {
            "hospital_name": "JVR Hospital Test",
            "tagline": "Compassion in Healthcare",
            "city": "Bengaluru",
            "currency_code": "INR",
            "currency_symbol": "₹",
            "timezone": "Asia/Kolkata",
            "date_format": "DD/MM/YYYY"
        },
        "departments": [
            {"name": "General Medicine", "code": "GEN_MED"},
            {"name": "Emergency", "code": "EMERGENCY"}
        ],
        "modules": {
            "dashboard": True,
            "patients": True,
            "opd": True,
            "ipd": True,
            "emergency": True,
            "pharmacy": True,
            "laboratory": True,
            "billing": True,
            "reports": True,
            "admin": True
        },
        "wards": [
            {"name": "General Ward", "ward_type": "General", "base_rate_per_day": 500, "bed_count": 5}
        ],
        "service_charges": [
            {"service_code": "OPD_CONSULT", "service_name": "OPD Consultation", "category": "CONSULTATION", "default_rate": 300}
        ],
        "admin_account": {
            "username": "test_admin",
            "password": "SecurePassword123!",
            "full_name": "Dr. Test Administrator"
        }
    }

    res = client.post("/api/setup/initialize", json=setup_payload)
    assert res.status_code == 200
    assert res.json()["success"] is True

    # 2. Test Invalid Credentials
    bad_login = client.post("/api/auth/login", json={"username": "test_admin", "password": "WrongPassword"})
    assert bad_login.status_code == 401

    # 3. Test Successful Administrator Login
    good_login = client.post("/api/auth/login", json={"username": "test_admin", "password": "SecurePassword123!"})
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]
    assert token is not None

    headers = {"Authorization": f"Bearer {token}"}

    # 4. Create Receptionist Staff User
    receptionist_role = db_session.query(Role).filter(Role.name == "Receptionist").first()
    user_res = client.post("/api/admin/users", json={
        "username": "test_receptionist",
        "password": "StaffPassword123!",
        "full_name": "Receptionist Anita",
        "role_id": receptionist_role.id
    }, headers=headers)
    assert user_res.status_code == 200

    # 5. Test Receptionist Login
    rec_login = client.post("/api/auth/login", json={"username": "test_receptionist", "password": "StaffPassword123!"})
    assert rec_login.status_code == 200
    rec_token = rec_login.json()["access_token"]
    rec_headers = {"Authorization": f"Bearer {rec_token}"}

    # 6. Test RBAC: Receptionist accessing Admin Settings must be denied (403 Forbidden)
    forbidden_res = client.get("/api/admin/settings", headers=rec_headers)
    assert forbidden_res.status_code == 403

    # 7. Test Safety Latch: Cannot deactivate the only administrator!
    admin_user = db_session.query(User).filter(User.username == "test_admin").first()
    safety_res = client.put(f"/api/admin/users/{admin_user.id}", json={"is_active": False}, headers=headers)
    assert safety_res.status_code == 400
    assert "Cannot deactivate" in safety_res.json()["detail"]

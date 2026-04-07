import { useState, useEffect } from "react";
import "./Dashboard.css";

const API_URL = "http://localhost:5000/api";

function AdminDashboard({ user, onLogout }) {
    const [activeTab, setActiveTab] = useState("properties");
    const [properties, setProperties] = useState([]);
    const [tenants, setTenants] = useState([]);
    const [leases, setLeases] = useState([]);
    const [battles, setBattles] = useState([]);
    const [showCreateProperty, setShowCreateProperty] = useState(false);
    const [newProperty, setNewProperty] = useState({
        address: "",
        unitNumber: "",
        bedrooms: 1,
        bathrooms: 1,
        squareFootage: 0,
        amenities: "",
        rules: ""
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [propRes, userRes, leaseRes, battleRes] = await Promise.all([
                fetch(`${API_URL}/properties`),
                fetch(`${API_URL}/users`),
                fetch(`${API_URL}/leases`),
                fetch(`${API_URL}/battles`)
            ]);

            setProperties(await propRes.json());
            const users = await userRes.json();
            setTenants(users.filter(u => u.role === "tenant"));
            setLeases(await leaseRes.json());
            setBattles(await battleRes.json());
        } catch (err) {
            console.error("Failed to fetch data:", err);
        }
    };

    const handleCreateProperty = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/properties`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...newProperty,
                    amenities: newProperty.amenities.split(",").map(a => a.trim()),
                    rules: newProperty.rules.split(",").map(r => r.trim()),
                    ownerId: user._id
                })
            });

            if (res.ok) {
                const created = await res.json();
                setProperties([...properties, created]);
                setShowCreateProperty(false);
                setNewProperty({ address: "", unitNumber: "", bedrooms: 1, bathrooms: 1, squareFootage: 0, amenities: "", rules: "" });
            }
        } catch (err) {
            console.error("Failed to create property:", err);
        }
    };

    const deleteProperty = async (id) => {
        if (!confirm("Delete this property?")) return;
        try {
            await fetch(`${API_URL}/properties/${id}`, { method: "DELETE" });
            setProperties(properties.filter(p => p._id !== id));
        } catch (err) {
            console.error("Failed to delete:", err);
        }
    };

    const updateBattleStatus = async (battleId, status, outcome) => {
        try {
            const res = await fetch(`${API_URL}/battles/${battleId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status,
                    outcome,
                    adminId: user._id
                })
            });

            if (res.ok) {
                alert(`Battle ${status}!`);
                fetchData();
            }
        } catch (err) {
            console.error("Failed to update battle:", err);
        }
    };

    const acceptBattle = (battle) => {
        const location = prompt("Confirm or change location:", battle.location || "");
        const date = prompt("Confirm or change date (YYYY-MM-DD):", battle.date ? battle.date.split('T')[0] : "");
        const time = prompt("Confirm or change time:", battle.time || "");

        if (location !== null) {
            updateBattleWithDetails(battle._id, "scheduled", null, location, date, time);
        }
    };

    const updateBattleWithDetails = async (battleId, status, outcome, location, date, time) => {
        try {
            const res = await fetch(`${API_URL}/battles/${battleId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status,
                    outcome,
                    location,
                    date,
                    time,
                    adminId: user._id
                })
            });

            if (res.ok) {
                alert(`Battle ${status}!`);
                fetchData();
            }
        } catch (err) {
            console.error("Failed to update battle:", err);
        }
    };

    const completeBattle = (battle) => {
        const outcome = prompt("Enter the outcome/result of the battle:");
        if (outcome) {
            updateBattleStatus(battle._id, "completed", outcome);
        }
    };

    const cancelBattle = (battle) => {
        const reason = prompt("Enter reason for cancellation (optional):", "Cancelled by admin");
        if (reason !== null) {
            updateBattleStatus(battle._id, "cancelled", reason);
        }
    };

    // Count pending battles for badge
    const pendingBattles = battles.filter(b => b.status === "pending").length;

    return (
        <div className="dashboard">
            <header>
                <h1>Combat Zillow - Admin</h1>
                <div className="user-info">
                    <span>Welcome, {user.name}</span>
                    <button onClick={onLogout}>Logout</button>
                </div>
            </header>

            <nav className="tabs">
                <button className={activeTab === "properties" ? "active" : ""} onClick={() => setActiveTab("properties")}>Properties</button>
                <button className={activeTab === "tenants" ? "active" : ""} onClick={() => setActiveTab("tenants")}>Tenants</button>
                <button className={activeTab === "leases" ? "active" : ""} onClick={() => setActiveTab("leases")}>Leases</button>
                <button className={activeTab === "battles" ? "active" : ""} onClick={() => setActiveTab("battles")}>
                    Battles {pendingBattles > 0 && <span style={{ background: "#e94560", color: "white", padding: "2px 8px", borderRadius: "10px", marginLeft: "5px", fontSize: "12px" }}>{pendingBattles}</span>}
                </button>
            </nav>

            <main>
                {activeTab === "properties" && (
                    <div className="section">
                        <div className="section-header">
                            <h2>Properties ({properties.length})</h2>
                            <button className="btn-primary" onClick={() => setShowCreateProperty(true)}>+ Add Property</button>
                        </div>

                        {showCreateProperty && (
                            <form className="create-form" onSubmit={handleCreateProperty}>
                                <h3>Create New Property</h3>
                                <input placeholder="Address" value={newProperty.address} onChange={(e) => setNewProperty({ ...newProperty, address: e.target.value })} required />
                                <input placeholder="Unit Number" value={newProperty.unitNumber} onChange={(e) => setNewProperty({ ...newProperty, unitNumber: e.target.value })} />
                                <div className="form-row">
                                    <input type="number" placeholder="Bedrooms" value={newProperty.bedrooms} onChange={(e) => setNewProperty({ ...newProperty, bedrooms: parseInt(e.target.value) })} />
                                    <input type="number" placeholder="Bathrooms" value={newProperty.bathrooms} onChange={(e) => setNewProperty({ ...newProperty, bathrooms: parseInt(e.target.value) })} />
                                    <input type="number" placeholder="Sq Ft" value={newProperty.squareFootage} onChange={(e) => setNewProperty({ ...newProperty, squareFootage: parseInt(e.target.value) })} />
                                </div>
                                <input placeholder="Amenities (comma separated)" value={newProperty.amenities} onChange={(e) => setNewProperty({ ...newProperty, amenities: e.target.value })} />
                                <input placeholder="Rules (comma separated)" value={newProperty.rules} onChange={(e) => setNewProperty({ ...newProperty, rules: e.target.value })} />
                                <div className="form-buttons">
                                    <button type="submit" className="btn-primary">Create</button>
                                    <button type="button" onClick={() => setShowCreateProperty(false)}>Cancel</button>
                                </div>
                            </form>
                        )}

                        <div className="cards">
                            {properties.map((prop) => (
                                <div key={prop._id} className="card">
                                    <h3>{prop.address}</h3>
                                    <p className="unit">Unit {prop.unitNumber || "N/A"}</p>
                                    <p>{prop.bedrooms} bed | {prop.bathrooms} bath | {prop.squareFootage} sqft</p>
                                    <p className="amenities">{prop.amenities?.join(", ")}</p>
                                    <div className="card-actions">
                                        <button className="btn-danger" onClick={() => deleteProperty(prop._id)}>Delete</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === "tenants" && (
                    <div className="section">
                        <h2>Tenants ({tenants.length})</h2>
                        <div className="cards">
                            {tenants.map((tenant) => (
                                <div key={tenant._id} className="card">
                                    <h3>{tenant.name}</h3>
                                    <p>{tenant.email}</p>
                                    <p>{tenant.phone}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === "leases" && (
                    <div className="section">
                        <h2>Leases ({leases.length})</h2>
                        <div className="cards">
                            {leases.map((lease) => (
                                <div key={lease._id} className="card">
                                    <h3>{lease.propertyId?.address || "Property"} - {lease.propertyId?.unitNumber}</h3>
                                    <p>Tenant: {lease.tenantId?.name || "Unknown"}</p>
                                    <p>Rent: ${lease.monthlyRent}/mo</p>
                                    <p>Start: {new Date(lease.startDate).toLocaleDateString()}</p>
                                    <p>End: {new Date(lease.endDate).toLocaleDateString()}</p>
                                    <p>Status: <span className={`status ${lease.status}`}>{lease.status}</span></p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === "battles" && (
                    <div className="section">
                        <h2>Battle Requests ({battles.length})</h2>

                        {battles.length === 0 ? (
                            <p>No battle requests.</p>
                        ) : (
                            <div className="cards">
                                {battles.map((battle) => (
                                    <div key={battle._id} className="card" style={{
                                        borderLeft: battle.status === "pending" ? "4px solid #e94560" :
                                            battle.status === "scheduled" ? "4px solid #ffc107" :
                                                battle.status === "completed" ? "4px solid #28a745" : "4px solid #6c757d"
                                    }}>
                                        <h3>{battle.subject}</h3>
                                        <p><strong>Tenant:</strong> {battle.tenantId?.name || "Unknown"}</p>
                                        <p><strong>Email:</strong> {battle.tenantId?.email || "N/A"}</p>
                                        <p><strong>Property:</strong> {battle.propertyId?.address || "Unknown"}</p>
                                        <p><strong>Location:</strong> {battle.location || "TBD"}</p>
                                        <p><strong>Date:</strong> {battle.date ? new Date(battle.date).toLocaleDateString() : "TBD"}</p>
                                        <p><strong>Time:</strong> {battle.time || "TBD"}</p>
                                        <p>Status: <span className={`status ${battle.status}`}>{battle.status}</span></p>

                                        {battle.outcome && (
                                            <div style={{ marginTop: "10px", padding: "10px", background: "#f5f5f5", borderRadius: "5px" }}>
                                                <strong>Outcome:</strong> {battle.outcome}
                                            </div>
                                        )}

                                        <div className="card-actions" style={{ marginTop: "15px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                                            {battle.status === "pending" && (
                                                <>
                                                    <button
                                                        className="btn-primary"
                                                        onClick={() => acceptBattle(battle)}
                                                    >
                                                        Accept & Schedule
                                                    </button>
                                                    <button
                                                        className="btn-danger"
                                                        onClick={() => cancelBattle(battle)}
                                                    >
                                                        Decline
                                                    </button>
                                                </>
                                            )}

                                            {battle.status === "scheduled" && (
                                                <>
                                                    <button
                                                        className="btn-primary"
                                                        style={{ background: "#28a745" }}
                                                        onClick={() => completeBattle(battle)}
                                                    >
                                                        Mark Complete
                                                    </button>
                                                    <button
                                                        className="btn-danger"
                                                        onClick={() => cancelBattle(battle)}
                                                    >
                                                        Cancel
                                                    </button>
                                                </>
                                            )}

                                            {(battle.status === "completed" || battle.status === "cancelled") && (
                                                <p style={{ color: "#666", fontStyle: "italic" }}>
                                                    This battle has been {battle.status}.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}

export default AdminDashboard;

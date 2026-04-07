import { useState, useEffect } from "react";
import "./Dashboard.css";

const API_URL = "http://localhost:5000/api";

function TenantDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("browse");
  const [allLeases, setAllLeases] = useState([]);
  const [properties, setProperties] = useState([]);
  const [myLeases, setMyLeases] = useState([]);
  const [myPayments, setMyPayments] = useState([]);
  const [showRentModal, setShowRentModal] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [myBattles, setMyBattles] = useState([]);
  const [showBattleModal, setShowBattleModal] = useState(false);
  const [newBattle, setNewBattle] = useState({
    subject: "",
    location: "",
    date: "",
    time: ""
  });
  const [rentForm, setRentForm] = useState({
    startDate: "",
    endDate: "",
    monthlyRent: 0
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [propRes, leaseRes, payRes, battleRes] = await Promise.all([
        fetch(`${API_URL}/properties`),
        fetch(`${API_URL}/leases`),
        fetch(`${API_URL}/payments`),
        fetch(`${API_URL}/battles`)
      ]);

      setProperties(await propRes.json());
      const leases = await leaseRes.json();
      setAllLeases(leases);
      setMyLeases(leases.filter(l => l.tenantId?._id === user._id || l.tenantId === user._id));
      const allPayments = await payRes.json();
      setMyPayments(allPayments.filter(p => p.tenantId?._id === user._id || p.tenantId === user._id));
      const allBattles = await battleRes.json();
      setMyBattles(allBattles.filter(b => b.tenantId?._id === user._id || b.tenantId === user._id));
    } catch (err) {
      console.error("Failed to fetch data:", err);
    }
  };

  const isAnyLeaseActive = (lease) => {
    const now = new Date();
    const endDate = new Date(lease.endDate);
    const startDate = new Date(lease.startDate);
    return lease.status === "active" && now >= startDate && now <= endDate;
  };

  const allRentedPropertyIds = allLeases
    .filter(isAnyLeaseActive)
    .map(l => l.propertyId?._id || l.propertyId);

  const isLeaseActive = (lease) => {
    const now = new Date();
    const endDate = new Date(lease.endDate);
    const startDate = new Date(lease.startDate);
    return lease.status === "active" && now >= startDate && now <= endDate;
  };

  const hasLeaseStarted = (lease) => {
    const now = new Date();
    const startDate = new Date(lease.startDate);
    return now >= startDate;
  };

  const activeLeases = myLeases.filter(isLeaseActive);

  const rentedPropertyIds = activeLeases.map(l => l.propertyId?._id || l.propertyId);

  const availableProperties = properties.filter(p => !allRentedPropertyIds.includes(p._id));

  const submitBattleRequest = async (e) => {
    e.preventDefault();

    const activeLease = activeLeases[0];
    if (!activeLease) {
      alert("You need an active lease to submit a battle request.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/battles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId: user._id,
          propertyId: activeLease.propertyId._id || activeLease.propertyId,
          subject: newBattle.subject,
          location: newBattle.location,
          date: newBattle.date,
          time: newBattle.time,
          status: "pending",
          outcome: null
        })
      });

      if (res.ok) {
        alert("Battle request submitted!");
        setShowBattleModal(false);
        setNewBattle({ subject: "", location: "", date: "", time: "" });
        fetchData();
      }
    } catch (err) {
      console.error("Failed to submit battle:", err);
    }
  };

  const openRentModal = (property) => {
    setSelectedProperty(property);
    setShowRentModal(true);
  };

  const handleRentProperty = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/leases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId: user._id,
          propertyId: selectedProperty._id,
          startDate: rentForm.startDate,
          endDate: rentForm.endDate,
          monthlyRent: rentForm.monthlyRent,
          securityDeposit: rentForm.monthlyRent,
          status: "active"
        })
      });

      if (res.ok) {
        alert("Property rented successfully!");
        setShowRentModal(false);
        setRentForm({ startDate: "", endDate: "", monthlyRent: 0 });
        fetchData();
      }
    } catch (err) {
      console.error("Failed to rent property:", err);
    }
  };

  const getMonthsInLease = (lease) => {
    const startDate = new Date(lease.startDate);
    const endDate = new Date(lease.endDate);
    const now = new Date();

    const effectiveEnd = now < endDate ? now : endDate;

    if (now < startDate) return 0;

    const months = (effectiveEnd.getFullYear() - startDate.getFullYear()) * 12
                   + (effectiveEnd.getMonth() - startDate.getMonth()) + 1;

    return Math.max(0, months);
  };

  const getLeasePayments = (lease) => {
    return myPayments.filter(p =>
      p.propertyId?._id === lease.propertyId?._id || p.propertyId === lease.propertyId?._id
    );
  };

  const getPaymentSummary = (lease) => {
    const payments = getLeasePayments(lease);
    const paidPayments = payments.filter(p => p.status === "paid");
    const pendingPayments = payments.filter(p => p.status === "pending" || p.status === "late");

    const monthsExpected = getMonthsInLease(lease);
    const totalPaid = paidPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalExpected = monthsExpected * lease.monthlyRent;
    const totalOwed = Math.max(0, totalExpected - totalPaid);
    const monthsOwed = Math.ceil(totalOwed / lease.monthlyRent);

    return {
      monthsExpected,
      monthsPaid: Math.floor(totalPaid / lease.monthlyRent),
      monthsOwed,
      totalExpected,
      totalPaid,
      totalOwed,
      pendingCount: pendingPayments.length,
      pendingAmount: pendingPayments.reduce((sum, p) => sum + p.amount, 0)
    };
  };

  const makePayment = async (lease) => {
    const summary = getPaymentSummary(lease);

    const existingPayment = myPayments.find(p =>
      (p.propertyId?._id === lease.propertyId?._id || p.propertyId === lease.propertyId?._id) &&
      (p.status === "pending" || p.status === "late")
    );

    if (existingPayment) {
      if (!confirm(`Pay $${existingPayment.amount} for this property?`)) return;

      try {
        const res = await fetch(`${API_URL}/payments/${existingPayment._id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...existingPayment,
            paidDate: new Date(),
            status: "paid"
          })
        });

        if (res.ok) {
          alert("Payment successful!");
          fetchData();
        }
      } catch (err) {
        console.error("Payment failed:", err);
      }
    } else if (summary.totalOwed > 0) {
      const choice = prompt(
        `You owe $${summary.totalOwed} (${summary.monthsOwed} month${summary.monthsOwed !== 1 ? 's' : ''}).\n\n` +
        `Enter amount to pay:\n` +
        `• ${lease.monthlyRent} = 1 month\n` +
        `• ${summary.totalOwed} = Full balance`,
        summary.totalOwed
      );

      if (!choice) return;

      const amount = parseFloat(choice);
      if (isNaN(amount) || amount <= 0) {
        alert("Please enter a valid amount");
        return;
      }

      try {
        const res = await fetch(`${API_URL}/payments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId: user._id,
            propertyId: lease.propertyId._id || lease.propertyId,
            amount: amount,
            dueDate: new Date(),
            paidDate: new Date(),
            status: "paid"
          })
        });

        if (res.ok) {
          alert("Payment successful!");
          fetchData();
        }
      } catch (err) {
        console.error("Payment failed:", err);
      }
    } else {
      const amount = prompt("No payment due. Enter amount for early payment:", lease.monthlyRent);
      if (!amount) return;

      try {
        const res = await fetch(`${API_URL}/payments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId: user._id,
            propertyId: lease.propertyId._id || lease.propertyId,
            amount: parseFloat(amount),
            dueDate: new Date(),
            paidDate: new Date(),
            status: "paid"
          })
        });

        if (res.ok) {
          alert("Payment successful!");
          fetchData();
        }
      } catch (err) {
        console.error("Payment failed:", err);
      }
    }
  };

  const hasMoneyOwed = (lease) => {
    const summary = getPaymentSummary(lease);
    return summary.totalOwed > 0 || summary.pendingCount > 0;
  };

  const getLeaseStatus = (lease) => {
    const now = new Date();
    const endDate = new Date(lease.endDate);
    const startDate = new Date(lease.startDate);

    if (lease.status === "terminated") return { text: "Terminated", class: "expired" };
    if (now < startDate) return { text: "Upcoming", class: "pending" };
    if (now > endDate) return { text: "Expired", class: "expired" };
    return { text: "Active", class: "active" };
  };

  return (
    <div className="dashboard">
      <header>
        <h1>Combat Zillow</h1>
        <div className="user-info">
          <span>Welcome, {user.name}</span>
          <button onClick={onLogout}>Logout</button>
        </div>
      </header>

      <nav className="tabs">
        <button className={activeTab === "browse" ? "active" : ""} onClick={() => setActiveTab("browse")}>Browse Properties</button>
        <button className={activeTab === "myProperty" ? "active" : ""} onClick={() => setActiveTab("myProperty")}>My Property</button>
        <button className={activeTab === "payments" ? "active" : ""} onClick={() => setActiveTab("payments")}>Payments</button>
        <button className={activeTab === "battles" ? "active" : ""} onClick={() => setActiveTab("battles")}>Battles</button>
        <button className={activeTab === "profile" ? "active" : ""} onClick={() => setActiveTab("profile")}>Profile</button>
      </nav>

      <main>
        {activeTab === "browse" && (
          <div className="section">
            <h2>Available Properties ({availableProperties.length})</h2>
            {availableProperties.length === 0 ? (
              <p>No available properties to rent, or you're already renting all listed properties.</p>
            ) : (
              <div className="cards">
                {availableProperties.map((prop) => (
                  <div key={prop._id} className="card property-card">
                    <h3>{prop.address}</h3>
                    <p className="unit">Unit {prop.unitNumber || "N/A"}</p>
                    <div className="property-details">
                      <span>{prop.bedrooms} bed</span>
                      <span>{prop.bathrooms} bath</span>
                      <span>{prop.squareFootage} sqft</span>
                    </div>
                    <p className="amenities"><strong>Amenities:</strong> {prop.amenities?.join(", ") || "None listed"}</p>
                    <p className="rules"><strong>Rules:</strong> {prop.rules?.join(", ") || "None"}</p>
                    <button className="btn-primary" onClick={() => openRentModal(prop)}>Rent This Property</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "myProperty" && (
          <div className="section">
            <h2>My Leases ({myLeases.length})</h2>
            {myLeases.length === 0 ? (
              <p>You don't have any leases. Browse properties to rent one!</p>
            ) : (
              <div className="cards">
                {myLeases.map((lease) => {
                  const status = getLeaseStatus(lease);
                  const leaseStarted = hasLeaseStarted(lease);
                  const leaseActive = isLeaseActive(lease);
                  const summary = getPaymentSummary(lease);
                  const owes = hasMoneyOwed(lease);

                  const canPay = leaseStarted && (leaseActive || owes);

                  return (
                    <div key={lease._id} className="card">
                      <h3>{lease.propertyId?.address || "Property"}</h3>
                      <p>Unit: {lease.propertyId?.unitNumber}</p>
                      <p>Rent: ${lease.monthlyRent}/month</p>
                      <p>Start: {new Date(lease.startDate).toLocaleDateString()}</p>
                      <p>End: {new Date(lease.endDate).toLocaleDateString()}</p>
                      <p>Status: <span className={`status ${status.class}`}>{status.text}</span></p>

                      <div style={{marginTop: "10px", padding: "10px", background: "#f5f5f5", borderRadius: "5px"}}>
                        <p style={{margin: "0 0 5px 0", fontWeight: "bold"}}>Payment Summary:</p>
                        <p style={{margin: "2px 0", fontSize: "14px"}}>
                          Months in lease: {summary.monthsExpected}
                        </p>
                        <p style={{margin: "2px 0", fontSize: "14px"}}>
                          Expected total: ${summary.totalExpected}
                        </p>
                        <p style={{margin: "2px 0", fontSize: "14px"}}>
                          Total paid: ${summary.totalPaid}
                        </p>
                        {summary.totalOwed > 0 ? (
                          <p style={{margin: "5px 0", fontSize: "16px", color: "#e94560", fontWeight: "bold"}}>
                            OWED: ${summary.totalOwed} ({summary.monthsOwed} month{summary.monthsOwed !== 1 ? 's' : ''})
                          </p>
                        ) : (
                          <p style={{margin: "5px 0", fontSize: "14px", color: "#155724", fontWeight: "bold"}}>
                            All caught up!
                          </p>
                        )}
                      </div>

                      {canPay ? (
                        <button className="btn-primary" style={{marginTop: "10px"}} onClick={() => makePayment(lease)}>
                          {owes ? `Pay Now ($${lease.monthlyRent})` : "Make Early Payment"}
                        </button>
                      ) : (
                        <p style={{color: "#666", fontStyle: "italic", marginTop: "10px"}}>
                          {!leaseStarted
                            ? "Lease not started yet"
                            : "Lease has ended - Paid in full"}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "payments" && (
          <div className="section">
            <h2>Payment History ({myPayments.length})</h2>
            {myPayments.length === 0 ? (
              <p>No payment history yet.</p>
            ) : (
              <div className="cards">
                {myPayments.map((payment) => (
                  <div key={payment._id} className="card">
                    <h3>${payment.amount}</h3>
                    <p>Property: {payment.propertyId?.address || "Property"}</p>
                    <p>Due: {new Date(payment.dueDate).toLocaleDateString()}</p>
                    <p>Paid: {payment.paidDate ? new Date(payment.paidDate).toLocaleDateString() : "Not paid"}</p>
                    <p>Status: <span className={`status ${payment.status}`}>{payment.status}</span></p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "battles" && (
          <div className="section">
            <div className="section-header">
              <h2>My Battle Requests ({myBattles.length})</h2>
              <button className="btn-primary" onClick={() => setShowBattleModal(true)}>+ New Request</button>
            </div>

            {myBattles.length === 0 ? (
              <p>No battle requests yet.</p>
            ) : (
              <div className="cards">
                {myBattles.map((battle) => (
                  <div key={battle._id} className="card">
                    <h3>{battle.subject}</h3>
                    <p><strong>Property:</strong> {battle.propertyId?.address || "Unknown"}</p>
                    <p><strong>Location:</strong> {battle.location || "TBD"}</p>
                    <p><strong>Date:</strong> {battle.date ? new Date(battle.date).toLocaleDateString() : "TBD"}</p>
                    <p><strong>Time:</strong> {battle.time || "TBD"}</p>
                    <p>Status: <span className={`status ${battle.status}`}>{battle.status}</span></p>
                    {battle.outcome && (
                      <p style={{marginTop: "10px", padding: "10px", background: "#f5f5f5", borderRadius: "5px"}}>
                        <strong>Outcome:</strong> {battle.outcome}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "profile" && (
          <div className="section">
            <h2>My Profile</h2>
            <div className="profile-card">
              <p><strong>Name:</strong> {user.name}</p>
              <p><strong>Username:</strong> {user.username}</p>
              <p><strong>Email:</strong> {user.email}</p>
              <p><strong>Phone:</strong> {user.phone || "Not provided"}</p>
              <p><strong>Emergency Contact:</strong> {user.emergencyContact?.name || "Not set"}</p>
            </div>
          </div>
        )}
      </main>

      {showRentModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>Rent: {selectedProperty.address}</h2>
            <form onSubmit={handleRentProperty}>
              <label>Start Date</label>
              <input type="date" value={rentForm.startDate} onChange={(e) => setRentForm({...rentForm, startDate: e.target.value})} required />
              <label>End Date</label>
              <input type="date" value={rentForm.endDate} onChange={(e) => setRentForm({...rentForm, endDate: e.target.value})} required />
              <label>Monthly Rent ($)</label>
              <input type="number" value={rentForm.monthlyRent} onChange={(e) => setRentForm({...rentForm, monthlyRent: parseFloat(e.target.value)})} required />
              <div className="form-buttons">
                <button type="submit" className="btn-primary">Confirm Rental</button>
                <button type="button" onClick={() => setShowRentModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBattleModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>Submit Battle Request</h2>
            <form onSubmit={submitBattleRequest}>
              <label>Subject/Issue</label>
              <input
                type="text"
                placeholder="What is the dispute about?"
                value={newBattle.subject}
                onChange={(e) => setNewBattle({...newBattle, subject: e.target.value})}
                required
              />
              <label>Preferred Location</label>
              <input
                type="text"
                placeholder="Where should it take place?"
                value={newBattle.location}
                onChange={(e) => setNewBattle({...newBattle, location: e.target.value})}
              />
              <label>Preferred Date</label>
              <input
                type="date"
                value={newBattle.date}
                onChange={(e) => setNewBattle({...newBattle, date: e.target.value})}
              />
              <label>Preferred Time</label>
              <input
                type="time"
                value={newBattle.time}
                onChange={(e) => setNewBattle({...newBattle, time: e.target.value})}
              />
              <div className="form-buttons">
                <button type="submit" className="btn-primary">Submit Request</button>
                <button type="button" onClick={() => setShowBattleModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default TenantDashboard;

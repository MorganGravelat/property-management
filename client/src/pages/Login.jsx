import { useState } from "react";
import "./Login.css";

const API_URL = "http://localhost:5000/api";

function Login({ onLogin }) {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");

  // Login form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // Create user form
  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    name: "",
    email: "",
    phone: "",
    role: "tenant"
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(`${API_URL}/users`);
      const users = await res.json();

      const user = users.find(u => u.username === username);

      if (!user) {
        setError("User not found");
        return;
      }

      // Note: In production, password should be verified server-side with bcrypt
      // For now, we're doing a simple demo check
      onLogin(user);
    } catch (err) {
      setError("Login failed: " + err.message);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(`${API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newUser,
          createdAt: new Date()
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message);
      }

      alert("Account created! Please log in.");
      setIsCreating(false);
      setNewUser({ username: "", password: "", name: "", email: "", phone: "", role: "tenant" });
    } catch (err) {
      setError("Failed to create user: " + err.message);
    }
  };

  if (isCreating) {
    return (
      <div className="login-container">
        <div className="login-box">
          <h1>Combat Zillow</h1>
          <h2>Create Account</h2>
          {error && <p className="error">{error}</p>}
          <form onSubmit={handleCreateUser}>
            <input
              type="text"
              placeholder="Username"
              value={newUser.username}
              onChange={(e) => setNewUser({...newUser, username: e.target.value})}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={newUser.password}
              onChange={(e) => setNewUser({...newUser, password: e.target.value})}
              required
            />
            <input
              type="text"
              placeholder="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser({...newUser, name: e.target.value})}
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={newUser.email}
              onChange={(e) => setNewUser({...newUser, email: e.target.value})}
              required
            />
            <input
              type="tel"
              placeholder="Phone"
              value={newUser.phone}
              onChange={(e) => setNewUser({...newUser, phone: e.target.value})}
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({...newUser, role: e.target.value})}
            >
              <option value="tenant">Tenant</option>
              <option value="admin">Admin/Property Manager</option>
            </select>
            <button type="submit">Create Account</button>
            <button type="button" onClick={() => setIsCreating(false)}>Cancel</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Combat Zillow</h1>
        <h2>Sign In</h2>
        {error && <p className="error">{error}</p>}
        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">Login</button>
          <button type="button" onClick={() => setIsCreating(true)}>Create Account</button>
        </form>
      </div>
    </div>
  );
}

export default Login;

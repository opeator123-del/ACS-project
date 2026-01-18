import React from "react";
import "../style/Navbar.css";


function Navbar({ username, onLogout }) {
  return (
    <nav>
      <h2>♟️ Chess App</h2>
      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
        <span>Bun venit, {username}</span>
        <button onClick={onLogout}>Logout</button>
      </div>
    </nav>
  );
}

export default Navbar;

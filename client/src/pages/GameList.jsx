import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

function GameList() {
    const [games, setGames] = useState([]);
    const [showColorModal, setShowColorModal] = useState(false);
    const [selectedLobby, setSelectedLobby] = useState(null);
    const [selectedColor, setSelectedColor] = useState(null);
    const location = useLocation();
    const navigate = useNavigate();
    const username = location.state?.username;

    useEffect(() => {
        const host = window.location.hostname;

        // ===========================
        //   LISTĂ LOBBY-URI
        // ===========================
        fetch(`http://${host}:8000/lobby/waiting`)
            .then((res) => res.json())
            .then((data) => setGames(data));
    }, []);

    // ===========================
    //      DESCHIDE MODAL CULOARE
    // ===========================
    const openColorModal = (lobby) => {
        setSelectedLobby(lobby);
        // Setăm culoarea opusă celei a creatorului
        if (lobby.creator_color === "white") {
            setSelectedColor("black");
        } else if (lobby.creator_color === "black") {
            setSelectedColor("white");
        } else {
            setSelectedColor("white"); // Default
        }
        setShowColorModal(true);
    };

    // ===========================
    //      JOIN în lobby
    // ===========================
    const joinGame = () => {
        if (!selectedLobby || !selectedColor) return;

        const host = window.location.hostname;
        const player_id = localStorage.getItem("player_id");

        fetch(`http://${host}:8000/lobby/join/${selectedLobby.id}?player_id=${player_id}&preferred_color=${selectedColor}`, {
            method: "POST",
        })
            .then((res) => {
                if (!res.ok) {
                    return res.json().then(err => {
                        throw new Error(err.detail || "Eroare la alăturare");
                    });
                }
                return res.json();
            })
            .then((data) => {
                setShowColorModal(false);
                navigate(`/play/${data.game_id}`, {
                    state: { username: username },
                });
            })
            .catch((err) => {
                alert(`Eroare: ${err.message}`);
            });
    };

    return (
        <div style={{ paddingTop: "120px", textAlign: "center", color: "white" }}>
            <h1>Jocuri Disponibile</h1>
            <p>Selectează un joc din listă:</p>

            {games.length === 0 ? (
                <p style={{ marginTop: "20px" }}>Nu există jocuri disponibile...</p>
            ) : (
                games.map((g) => (
                    <div
                        key={g.id}
                        style={{
                            margin: "15px",
                            padding: "15px",
                            background: "#1b222c",
                            borderRadius: "10px",
                        }}
                    >
                        <strong>Lobby #{g.id}</strong>
                        {g.creator_color && (
                            <p style={{ fontSize: "14px", marginTop: "5px", opacity: 0.8 }}>
                                Creatorul joacă cu: {g.creator_color === "white" ? "Alb ♔" : "Negru ♚"}
                            </p>
                        )}
                        <button
                            style={{ marginTop: "10px", padding: "8px 20px" }}
                            onClick={() => openColorModal(g)}
                        >
                            Join
                        </button>
                    </div>
                ))
            )}

            {/* MODAL PENTRU ALEGEREA CULORII */}
            {showColorModal && selectedLobby && (
                <div
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: "rgba(0, 0, 0, 0.8)",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        zIndex: 1000,
                    }}
                    onClick={() => setShowColorModal(false)}
                >
                    <div
                        style={{
                            background: "#1e293b",
                            padding: "40px",
                            borderRadius: "15px",
                            maxWidth: "500px",
                            width: "90%",
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 style={{ marginBottom: "20px" }}>Alege culoarea cu care vrei să joci</h2>
                        
                        {selectedLobby.creator_color && (
                            <p style={{ marginBottom: "30px", opacity: 0.8 }}>
                                Creatorul joacă cu: <strong>{selectedLobby.creator_color === "white" ? "Alb ♔" : "Negru ♚"}</strong>
                            </p>
                        )}

                        <div style={{ 
                            display: "flex", 
                            gap: "20px", 
                            justifyContent: "center",
                            marginBottom: "30px"
                        }}>
                            {/* Opțiune Alb */}
                            {selectedLobby.creator_color !== "white" && (
                                <div
                                    onClick={() => setSelectedColor("white")}
                                    style={{
                                        padding: "25px",
                                        background: selectedColor === "white" ? "#6366f1" : "#334155",
                                        borderRadius: "10px",
                                        cursor: "pointer",
                                        border: selectedColor === "white" ? "3px solid #818cf8" : "3px solid transparent",
                                        transition: "all 0.3s",
                                        minWidth: "150px"
                                    }}
                                >
                                    <div style={{ fontSize: "50px", marginBottom: "10px" }}>♔</div>
                                    <div style={{ fontSize: "20px", fontWeight: "bold" }}>Alb</div>
                                </div>
                            )}

                            {/* Opțiune Negru */}
                            {selectedLobby.creator_color !== "black" && (
                                <div
                                    onClick={() => setSelectedColor("black")}
                                    style={{
                                        padding: "25px",
                                        background: selectedColor === "black" ? "#6366f1" : "#334155",
                                        borderRadius: "10px",
                                        cursor: "pointer",
                                        border: selectedColor === "black" ? "3px solid #818cf8" : "3px solid transparent",
                                        transition: "all 0.3s",
                                        minWidth: "150px"
                                    }}
                                >
                                    <div style={{ fontSize: "50px", marginBottom: "10px" }}>♚</div>
                                    <div style={{ fontSize: "20px", fontWeight: "bold" }}>Negru</div>
                                </div>
                            )}
                        </div>

                        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
                            <button
                                onClick={() => setShowColorModal(false)}
                                style={{
                                    padding: "10px 20px",
                                    background: "#475569",
                                    color: "white",
                                    border: "none",
                                    borderRadius: "5px",
                                    cursor: "pointer"
                                }}
                            >
                                Anulează
                            </button>
                            <button
                                onClick={joinGame}
                                disabled={!selectedColor}
                                style={{
                                    padding: "10px 20px",
                                    background: selectedColor ? "#6366f1" : "#475569",
                                    color: "white",
                                    border: "none",
                                    borderRadius: "5px",
                                    cursor: selectedColor ? "pointer" : "not-allowed"
                                }}
                            >
                                Confirmă
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default GameList;

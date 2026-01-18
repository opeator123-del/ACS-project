import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

function CreateGame() {
    const location = useLocation();
    const navigate = useNavigate();
    const username = location.state?.username;

    const [lobbyId, setLobbyId] = useState(null);
    const [selectedColor, setSelectedColor] = useState("white"); // white sau black
    const [isCreating, setIsCreating] = useState(false);

    const createLobby = () => {
        if (isCreating) return;
        
        setIsCreating(true);
        const host = window.location.hostname;
        const player_id = localStorage.getItem("player_id");

        // ===========================
        //  CREAȚI LOBBY CU CULOARE
        // ===========================
        fetch(`http://${host}:8000/lobby/create?player_id=${player_id}&preferred_color=${selectedColor}`, {
            method: "POST",
        })
            .then((res) => res.json())
            .then((data) => {
                setLobbyId(data.lobby_id);

                // ===========================
                //   CONECTARE WEBSOCKET
                // ===========================
                const ws = new WebSocket(
                    `ws://${host}:8000/lobby/ws/${data.lobby_id}`
                );

                ws.onopen = () => console.log("WS conectat la lobby");

                ws.onmessage = (event) => {
                    console.log("Mesaj WS:", event.data);

                    if (event.data === "opponent_joined") {
                        ws.close();
                        navigate(`/play/${data.game_id}`, {
                            state: { username: username },
                        });
                    }
                };

                ws.onclose = () => console.log("WS lobby închis");
            })
            .catch((err) => {
                console.error("Eroare la crearea lobby-ului:", err);
                setIsCreating(false);
            });
    };

    return (
        <div style={{ paddingTop: "120px", textAlign: "center", color: "white" }}>
            <h1>Creezi o partidă nouă ♟️</h1>

            {!lobbyId ? (
                <div style={{ marginTop: "40px" }}>
                    <h2 style={{ marginBottom: "30px" }}>Alege culoarea cu care vrei să joci:</h2>
                    
                    <div style={{ 
                        display: "flex", 
                        gap: "30px", 
                        justifyContent: "center",
                        marginBottom: "30px"
                    }}>
                        {/* Opțiune Alb */}
                        <div
                            onClick={() => setSelectedColor("white")}
                            style={{
                                padding: "30px",
                                background: selectedColor === "white" ? "#6366f1" : "#1e293b",
                                borderRadius: "15px",
                                cursor: "pointer",
                                border: selectedColor === "white" ? "3px solid #818cf8" : "3px solid transparent",
                                transition: "all 0.3s",
                                minWidth: "200px"
                            }}
                        >
                            <div style={{ fontSize: "60px", marginBottom: "10px" }}>♔</div>
                            <div style={{ fontSize: "24px", fontWeight: "bold" }}>Alb</div>
                            <div style={{ fontSize: "14px", marginTop: "5px", opacity: 0.8 }}>
                                Mută primul
                            </div>
                        </div>

                        {/* Opțiune Negru */}
                        <div
                            onClick={() => setSelectedColor("black")}
                            style={{
                                padding: "30px",
                                background: selectedColor === "black" ? "#6366f1" : "#1e293b",
                                borderRadius: "15px",
                                cursor: "pointer",
                                border: selectedColor === "black" ? "3px solid #818cf8" : "3px solid transparent",
                                transition: "all 0.3s",
                                minWidth: "200px"
                            }}
                        >
                            <div style={{ fontSize: "60px", marginBottom: "10px" }}>♚</div>
                            <div style={{ fontSize: "24px", fontWeight: "bold" }}>Negru</div>
                            <div style={{ fontSize: "14px", marginTop: "5px", opacity: 0.8 }}>
                                Mută al doilea
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={createLobby}
                        disabled={isCreating}
                        style={{
                            padding: "15px 40px",
                            fontSize: "18px",
                            fontWeight: "bold",
                            background: isCreating ? "#475569" : "#6366f1",
                            color: "white",
                            border: "none",
                            borderRadius: "10px",
                            cursor: isCreating ? "not-allowed" : "pointer",
                            transition: "all 0.3s"
                        }}
                    >
                        {isCreating ? "Se creează..." : "Creează Joc"}
                    </button>
                </div>
            ) : (
                <>
                    <h2>Lobby ID: {lobbyId}</h2>
                    <p>Așteaptă adversarul să se conecteze...</p>
                    <p style={{ marginTop: "10px", fontSize: "14px", opacity: 0.8 }}>
                        Vei juca cu: <strong>{selectedColor === "white" ? "Alb ♔" : "Negru ♚"}</strong>
                    </p>
                </>
            )}
        </div>
    );
}

export default CreateGame;

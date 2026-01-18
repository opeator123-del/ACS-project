import React, { useState, useEffect, useRef } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import "../style/PlayPages.css";

function PlayPages() {
  const { gameId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const username = location.state?.username || sessionStorage.getItem("username") || "Guest";

  // Game state
  const [game, setGame] = useState(new Chess());
  const [socket, setSocket] = useState(null);

  // Chat
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  // IMPORTANT: null pana se determină culoarea
  const [playerColor, setPlayerColor] = useState(null); // "white" | "black" | null

  const boardWidth = 460;
  const colorDeterminedRef = useRef(false);

  useEffect(() => {
    console.log("🎮 PlayPages montat");
    console.log("GameId:", gameId);
  }, [gameId]);

  useEffect(() => {
    console.log("🔄 FEN:", game.fen());
  }, [game]);

  // ======================================
  //     DETERMINARE CULOARE JUCĂTOR
  // ======================================
  useEffect(() => {
    const host = window.location.hostname;
    const player_id = sessionStorage.getItem("player_id");

    if (!player_id) {
      console.error("❌ Player ID nu este în sessionStorage");
      setPlayerColor(null);
      return;
    }

    const fetchGameInfo = async () => {
      try {
        const res = await fetch(`http://${host}:8000/lobby/game/${gameId}`);
        if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
        const data = await res.json();

        console.log("📋 Game info:", data);
        console.log("📋 player_id:", player_id);

        const currentPlayerId = parseInt(player_id, 10);
        const whiteId =
          data.white_player_id !== null && data.white_player_id !== undefined
            ? parseInt(data.white_player_id, 10)
            : null;
        const blackId =
          data.black_player_id !== null && data.black_player_id !== undefined
            ? parseInt(data.black_player_id, 10)
            : null;

        if (whiteId !== null && currentPlayerId === whiteId) {
          setPlayerColor("white");
          colorDeterminedRef.current = true;
          console.log("✅ Sunt ALB");
          return;
        }

        if (blackId !== null && currentPlayerId === blackId) {
          setPlayerColor("black");
          colorDeterminedRef.current = true;
          console.log("✅ Sunt NEGRU");
          return;
        }

        // NU ghicim culoarea — așteptăm info corect
        console.warn("⚠️ Culoarea nu e determinată încă. Aștept...");
        setPlayerColor(null);
      } catch (err) {
        console.error("❌ Eroare fetch game info:", err);
        setPlayerColor(null);
      }
    };

    fetchGameInfo();

    let attempts = 0;
    const maxAttempts = 10; // 20 sec

    const intervalId = setInterval(() => {
      attempts++;
      if (colorDeterminedRef.current || attempts >= maxAttempts) {
        clearInterval(intervalId);
        return;
      }
      fetchGameInfo();
    }, 2000);

    return () => clearInterval(intervalId);
  }, [gameId]);

  // ======================================
  //             INITIALIZARE WS
  // ======================================
  useEffect(() => {
    const host = window.location.hostname;
    const ws = new WebSocket(`ws://${host}:8000/ws/game/${gameId}`);

    ws.onopen = () => {
      console.log("✅ WS conectat:", gameId);
      setSocket(ws);
    };

    ws.onclose = () => {
      console.log("❌ WS deconectat");
      setSocket(null);
    };

    ws.onerror = (err) => console.error("WS error:", err);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("📩 WS:", data);

        if (data.type === "move") {
          setGame((prev) => {
            try {
              const g = new Chess();

              // ideal: server trimite fen
              if (data.fen) {
                g.load(data.fen);
                return g;
              }

              // fallback: aplicăm mutarea peste prev
              g.load(prev.fen());
              const mv = g.move({ from: data.from, to: data.to, promotion: "q" });
              if (!mv) return prev;
              return g;
            } catch {
              return prev;
            }
          });
        }

        if (data.type === "chat") {
          setMessages((prev) => [...prev, { user: data.user, text: data.chat }]);
        }

        if (data.type === "move_error") {
          const msg = data.message || "Mutare respinsă de server!";
          console.error("move_error:", msg);
          alert(msg);
        }
      } catch (err) {
        console.error("WS parse error:", err);
      }
    };

    return () => {
      ws.close();
      setSocket(null);
    };
  }, [gameId]);

  // ======================================
  //              MUTARE LOCALĂ
  // ======================================
  const handleMove = (sourceSquare, targetSquare) => {
    // dacă nu e stabilită culoarea încă -> nu permitem
    if (!playerColor) {
      console.log("⏳ Culoarea nu este stabilită încă.");
      return false;
    }

    try {
      const gameCopy = new Chess(game.fen());

      const isWhiteTurn = gameCopy.turn() === "w";
      const myTurn =
        (isWhiteTurn && playerColor === "white") ||
        (!isWhiteTurn && playerColor === "black");

      if (!myTurn) {
        console.log("❌ Nu este rândul tău.");
        return false;
      }

      const move = gameCopy.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      if (!move) {
        console.log("❌ Mutare invalidă");
        return false;
      }

      // feedback instant
      setGame(gameCopy);

      // trimite la server
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({
            type: "move",
            from: sourceSquare,
            to: targetSquare,
            player: username,
          })
        );
        return true;
      }

      console.log("❌ WS nu e deschis, revert");
      setGame(new Chess(game.fen()));
      return false;
    } catch (err) {
      console.error("❌ Eroare la mutare:", err);
      return false;
    }
  };

  // ======================================
  //                  CHAT
  // ======================================
  const sendMessage = () => {
    if (!input.trim()) return;

    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          type: "chat",
          user: username,
          chat: input,
        })
      );
    }

    setMessages((prev) => [...prev, { user: username, text: input }]);
    setInput("");
  };

  return (
    <>
      <Navbar username={username} onLogout={() => navigate("/")} />

      <main className="play-page">
        <div className="board-area">
          <h1 className="title">Joc de șah în timp real ♟️</h1>
          <h2 style={{ color: "var(--muted)" }}>Game ID: {gameId}</h2>

          <p style={{ color: "var(--muted)", marginTop: "10px" }}>
            Joci cu:{" "}
            <strong>
              {playerColor === "white"
                ? "Alb ♔"
                : playerColor === "black"
                  ? "Negru ♚"
                  : "Se încarcă..."}
            </strong>
          </p>

          <div className="game-layout">
            <div className="chess-box" style={{ width: boardWidth }}>
              <div className="timer-box">
                <div className="timer white">♔ Alb: 10:00</div>
                <div className="timer black">♚ Negru: 10:00</div>
              </div>

              <Chessboard
                position={game.fen()}
                boardWidth={boardWidth}
                boardOrientation={playerColor === "black" ? "black" : "white"}
                customBoardStyle={{
                  borderRadius: "15px",
                  boxShadow: "0 5px 18px rgba(0,0,0,0.6)",
                }}
                options={{
                  onPieceDrop: ({ sourceSquare, targetSquare }) => {
                    const result = handleMove(sourceSquare, targetSquare);
                    return result; // IMPORTANT
                  },
                  arePiecesDraggable: playerColor !== null, // blocat până se stabilește
                }}
              />
            </div>

            <div className="chat-box">
              <div className="chat-messages">
                {messages.length === 0 ? (
                  <p className="muted">💬 Nicio conversație încă</p>
                ) : (
                  messages.map((m, i) => (
                    <div key={i} className="chat-message">
                      <strong>{m.user}:</strong> {m.text}
                    </div>
                  ))
                )}
              </div>

              <div className="chat-input">
                <input
                  type="text"
                  placeholder="Scrie un mesaj..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                />
                <button onClick={sendMessage}>Trimite</button>
              </div>
            </div>
          </div>

          <button
            className="btn back-btn"
            onClick={() => navigate("/home", { state: { username } })}
            style={{ marginTop: "25px" }}
          >
            ← Înapoi la meniu
          </button>
        </div>
      </main>
    </>
  );
}

export default PlayPages;


import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import "../App.css";
import "../style/HomePage.css";


function HomePage() {
    const location = useLocation();
    const navigate = useNavigate();
    const username = location.state?.username || "Guest";

    return (
        <>
            <Navbar username={username} onLogout={() => navigate("/")} />
            <main>
                <div className="home-wrap">
                    <h1>Bine ai venit, {username} ♟️</h1>
                    <p>Aceasta este pagina principală a aplicației de șah.</p>

                    <div className="home-card">
                        <p>Aici va apărea tabla de șah sau alte opțiuni ale aplicației.</p>
                        <div className="home-actions">
                            <button
                                className="btn"
                                onClick={() => navigate("/play", { state: { username } })}
                            >
                                Joacă acum
                            </button>
                            <button className="btn">Clasament</button>

                            <button onClick={() => navigate("/create-game", { state: { username } })}>
                                Creează joc
                            </button>

                            <button onClick={() => navigate("/game-list", { state: { username } })}>
                                Caută joc
                            </button>


                        </div>
                    </div>
                </div>
            </main>
        </>
    );
}

export default HomePage;

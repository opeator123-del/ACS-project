from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Dict, List
import threading
import time
import asyncio
import chess

router = APIRouter(prefix="/ws", tags=["WebSocket"])

active_connections: Dict[int, List[WebSocket]] = {}
active_games = {}


class Game:
    def __init__(self, game_id: int):
        self.id = game_id
        self.board = chess.Board()  # Starea jocului de șah
        self.white_time = 600  # 10 minute
        self.black_time = 600
        self.turn = "white"
        self.running = True
        self.lock = threading.Lock()

    def switch_turn(self):
        self.turn = "black" if self.turn == "white" else "white"


def timer_thread(game_id: int):
    game = active_games[game_id]

    while game.running:
        time.sleep(1)
        with game.lock:
            if game.turn == "white":
                game.white_time -= 1
            else:
                game.black_time -= 1

            ws_list = active_connections.get(game_id, [])

            # trimite doar dacă mai există conexiuni
            if not ws_list:
                continue

            # O singură buclă asyncio pentru toate ws
            async def broadcast_timer():
                for ws in ws_list:
                    try:
                        await ws.send_json({
                            "type": "timer_update",
                            "white_time": game.white_time,
                            "black_time": game.black_time,
                            "turn": game.turn
                        })
                    except Exception:
                        pass

            asyncio.run(broadcast_timer())

            if game.white_time <= 0 or game.black_time <= 0:
                game.running = False
                result = "Negrul câștigă (timp)" if game.white_time <= 0 else "Alb câștigă (timp)"

                async def broadcast_game_over():
                    for ws in ws_list:
                        try:
                            await ws.send_json({
                                "type": "game_over",
                                "result": result
                            })
                        except Exception:
                            pass

                asyncio.run(broadcast_game_over())
                break


@router.websocket("/game/{game_id}")
async def websocket_endpoint(websocket: WebSocket, game_id: int):
    await websocket.accept()

    if game_id not in active_connections:
        active_connections[game_id] = []
        active_games[game_id] = Game(game_id)

        t = threading.Thread(target=timer_thread, args=(game_id,), daemon=True)
        t.start()

    active_connections[game_id].append(websocket)
    game = active_games[game_id]

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            # Mutare de șah
            if msg_type == "move":
                from_sq = data.get("from")
                to_sq = data.get("to")
                player = data.get("player")
                
                print(f"[SERVER] Mutare primită: {from_sq} -> {to_sq} de la {player}")

                # Validăm mutarea pe server
                try:
                    with game.lock:
                        # Verificăm dacă mutarea este validă
                        move_uci = f"{from_sq}{to_sq}"
                        move = None
                        
                        # Obținem lista de mutări legale
                        legal_moves_list = list(game.board.legal_moves)
                        print(f"[SERVER] Mutări legale disponibile: {len(legal_moves_list)}")
                        
                        # Verificăm dacă mutarea este legală (fără promovare)
                        try:
                            test_move = chess.Move.from_uci(move_uci)
                            if test_move in legal_moves_list:
                                move = test_move
                                print(f"[SERVER] Mutare validă fără promovare: {move_uci}")
                        except Exception as e:
                            print(f"[SERVER] Eroare la testare mutare fără promovare: {e}")
                        
                        # Dacă nu e validă, încercăm cu promovare
                        if move is None:
                            try:
                                test_move = chess.Move.from_uci(f"{move_uci}q")
                                if test_move in legal_moves_list:
                                    move = test_move
                                    print(f"[SERVER] Mutare validă cu promovare: {move_uci}q")
                            except Exception as e:
                                print(f"[SERVER] Eroare la testare mutare cu promovare: {e}")
                        
                        # Dacă încă nu e validă, mutarea e invalidă
                        if move is None:
                            print(f"[SERVER] Mutare invalidă: {move_uci}")
                            await websocket.send_json({
                                "type": "move_error",
                                "message": "Mutare invalidă"
                            })
                            continue
                        
                        # Aplicăm mutarea pe board-ul serverului
                        game.board.push(move)
                        print(f"[SERVER] Mutare aplicată. FEN nou: {game.board.fen()}")
                        
                        # Actualizăm turnul
                        game.switch_turn()
                        
                        # Verificăm dacă jocul s-a terminat
                        if game.board.is_checkmate():
                            game.running = False
                            result = "Alb câștigă" if game.turn == "black" else "Negru câștigă"
                        elif game.board.is_stalemate() or game.board.is_insufficient_material():
                            game.running = False
                            result = "Remiză"
                        else:
                            result = None
                        
                except Exception as e:
                    # Eroare la validare - trimitem eroare
                    print(f"[SERVER] Eroare la validare mutare: {e}")
                    import traceback
                    traceback.print_exc()
                    await websocket.send_json({
                        "type": "move_error",
                        "message": f"Eroare: {str(e)}"
                    })
                    continue

                # construim mesajul COMPLET
                message = {
                    "type": "move",
                    "from": from_sq,
                    "to": to_sq,
                    "player": player,
                    "fen": game.board.fen()  # Trimitem și starea completă pentru sincronizare
                }
                
                if result:
                    message["game_over"] = True
                    message["result"] = result

                print(f"[SERVER] Trimit mutare tuturor jucătorilor: {len(active_connections[game_id])} conexiuni")
                # trimitem mutarea tuturor jucătorilor (inclusiv celui care a făcut mutarea pentru consistență)
                for conn in active_connections[game_id]:
                    try:
                        await conn.send_json(message)
                        print(f"[SERVER] Mesaj trimis către conexiune")
                    except Exception as e:
                        print(f"[SERVER] Eroare la trimitere mesaj: {e}")


            # Chat
            elif msg_type == "chat":
                for conn in active_connections[game_id]:
                    if conn != websocket:
                        await conn.send_json(data)

    except WebSocketDisconnect:
        active_connections[game_id].remove(websocket)
        if not active_connections[game_id]:
            del active_connections[game_id]
            del active_games[game_id]

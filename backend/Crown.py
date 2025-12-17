# ============================================================================
# IMPORTS - External libraries needed for the API
# ============================================================================
from datetime import datetime
from typing import Dict, Optional

from flask import Flask, jsonify, request
from flask_cors import CORS


# ============================================================================
# CROWNMANAGER CLASS - Business logic for managing button/candle state
# ============================================================================
# This class encapsulates all the logic for reading, updating, and toggling
# the state of the 4 candles. It keeps state in a dictionary (self.candles).
# In production, you'd swap this to use a database instead.

class CrownManager:
    """Manages the state of all candles/buttons.
    
    This is the "business logic" layer that knows how to:
    - Initialize candles with default state
    - Get individual or all candles
    - Update state and touched flags
    - Toggle candles on/off
    - Reset everything to defaults
    """

    def __init__(self):

        """Constructor: called once when the app starts.
        
        Initializes the internal candles dictionary with 4 buttons,
        all set to OFF (state=False) and not yet touched.
        """
        
        self.candles: Dict[int, Dict[str, object]] = self._init_candles()

    def _init_candles(self) -> Dict[int, Dict[str, object]]:

        """PRIVATE: Create fresh candle state (called by __init__ and reset()).
        
        Returns a dictionary where each key is a candle ID (1-4) and each value
        is a dictionary containing: id, label, state (bool), touched (bool), updated_at (ISO timestamp).
        
        The underscore prefix (_init_candles) signals this is "private"—meant for
        internal use only, not called directly from Flask routes.
        """

        return {
            i: {
                "id": i,
                "label": f"Candle {i}",
                "state": False,  # All start OFF
                "touched": False,  # No one has interacted yet
                "updated_at": self._now(),  # Timestamp of creation
            }
            for i in range(1, 5)  # Create 4 candles (IDs 1, 2, 3, 4)
        }

    @staticmethod
    def _now() -> str:

        """PRIVATE: Get current timestamp in ISO 8601 UTC format.
        
        Returns a string like "2025-12-07T15:30:45.123456Z" that's consistent
        across all candle updates. The @staticmethod decorator means this method
        doesn't need 'self' (it's a utility function on the class).
        """

        return datetime.utcnow().isoformat() + "Z"

    def get_all(self) -> list:

        """PUBLIC: Return all 4 candles as a list (for GET /candles).
        
        Converts self.candles.values() (dictionary values) into a list
        so it serializes nicely to JSON for the frontend.
        """

        return list(self.candles.values())

    def get_one(self, candle_id: int) -> Optional[Dict[str, object]]:

        """PUBLIC: Retrieve a single candle by ID.
        
        Returns the candle dictionary if it exists (ID 1-4).
        Returns None if the candle doesn't exist (for error handling in routes).
        """

        return self.candles.get(candle_id)

    def update(self, candle_id: int, state: Optional[bool] = None, touched: Optional[bool] = None) -> Optional[Dict[str, object]]:
        
        """PUBLIC: Update a candle's state and/or touched flag (for PATCH /candles/<id>).
        
        Args:
            candle_id: Which candle to update (1-4).
            state: If provided, set the candle ON (True) or OFF (False).
            touched: If provided, mark as touched (True) or not (False).
        
        Returns the updated candle dictionary, or None if candle not found.
        Also updates the 'updated_at' timestamp automatically.
        """

        candle = self.get_one(candle_id)
        if not candle:
            return None  # Candle doesn't exist

        # Only update fields that were explicitly provided (not None)
        if state is not None:
            candle["state"] = bool(state)
        if touched is not None:
            candle["touched"] = bool(touched)

        # Always update the timestamp
        candle["updated_at"] = self._now()
        return candle

    def toggle(self, candle_id: int) -> Optional[Dict[str, object]]:

        """PUBLIC: Flip a candle ON → OFF or OFF → ON (for POST /candles/<id>/toggle).
        
        This is the main action: it flips the state to its opposite and marks
        the candle as touched (since someone interacted with it).
        
        Returns the updated candle, or None if not found.
        """

        candle = self.get_one(candle_id)
        if not candle:
            return None  # Candle doesn't exist

        # Toggle: if state is True, make it False; if False, make it True
        candle["state"] = not bool(candle["state"])
        candle["touched"] = True  # Mark that someone clicked this
        candle["updated_at"] = self._now()  # Update the timestamp
        return candle

    def reset(self) -> list:

        """PUBLIC: Reset all candles to their initial state (for POST /candles/reset).
        
        Useful during development/testing—clears all toggle history.
        Returns the fresh list of candles.
        """
        
        self.candles = self._init_candles()
        return self.get_all()


# ============================================================================
# FLASK APP INITIALIZATION - Set up the Flask server and enable cross-origin requests
# ============================================================================

# Create one instance of the CrownManager when the app starts.
# This manager is now shared by all HTTP routes below.

manager = CrownManager()

# Initialize the Flask web application.
# __name__ tells Flask "use this module's name for logging and finding resources".

app = Flask(__name__)

# Enable CORS (Cross-Origin Resource Sharing) so the Next.js frontend at localhost:3000
# can make HTTP requests to this backend at localhost:8000.
# Without this, the browser blocks cross-origin requests for security reasons.

CORS(app, origins=["http://localhost:3000", "http://127.0.0.1:3000"])


# ============================================================================
# FLASK ROUTES - HTTP endpoints that the frontend calls
# ============================================================================
# Each route handler:
# 1. Calls a manager method to do the business logic
# 2. Checks for errors and returns appropriate HTTP status codes
# 3. Converts the result to JSON for the frontend
#
# The routes are thin—they don't implement logic themselves, just delegate to CrownManager.

@app.get("/health")
def health():

    """GET /health - Simple healthcheck endpoint.
    
    Returns {"status": "ok"} to confirm the backend is running.
    Useful for monitoring and debugging connection issues.
    """

    return jsonify({"status": "ok"})


@app.get("/candles")
def list_candles():

    """GET /candles - Fetch all 4 candles and their current state.
    
    Returns a JSON array of candle objects:
    [
      {"id": 1, "label": "Candle 1", "state": false, "touched": false, "updated_at": "..."},
      ...
    ]
    
    The frontend calls this on page load and periodically to stay in sync.
    """

    return jsonify(manager.get_all())


@app.get("/candles/<int:candle_id>")
def get_candle(candle_id: int):

    """GET /candles/<id> - Fetch a single candle by ID.
    
    Args:
        candle_id: The candle ID (1-4). Flask converts <int:candle_id> to a Python int.
    
    Returns 200 with the candle object, or 404 if the ID doesn't exist.
    """

    candle = manager.get_one(candle_id)
    if not candle:
        # Return a 404 error with a descriptive message
        return jsonify({"detail": "Candle not found"}), 404
    return jsonify(candle)


@app.patch("/candles/<int:candle_id>")
def update_candle(candle_id: int):

    """PATCH /candles/<id> - Partially update a candle's state.
    
    Expects a JSON body like: {"state": true, "touched": false}
    Only fields present in the body are updated; others are left unchanged.
    
    Returns the updated candle or 404 if not found.
    """

    # Get the JSON body from the request (returns {} if empty)
    payload = request.get_json(silent=True) or {}
    
    # Call manager to update, passing only the fields from the request
    candle = manager.update(candle_id, state=payload.get("state"), touched=payload.get("touched"))
    if not candle:
        return jsonify({"detail": "Candle not found"}), 404
    return jsonify(candle)


@app.post("/candles/<int:candle_id>/toggle")
def toggle_candle(candle_id: int):

    """POST /candles/<id>/toggle - Toggle a candle ON ↔ OFF.
    
    This is the main interaction: flips the state and marks as touched.
    No request body needed.
    
    Returns the updated candle or 404 if not found.
    """
    candle = manager.toggle(candle_id)
    if not candle:
        return jsonify({"detail": "Candle not found"}), 404
    return jsonify(candle)


@app.post("/candles/reset")
def reset_candles():

    """POST /candles/reset - Reset all candles to their initial state (OFF, not touched).
    
    Useful during development/testing to clear interaction history.
    No request body needed.
    
    Returns an array of all reset candles.
    """
    return jsonify(manager.reset())


# ============================================================================
# APP ENTRY POINT - Run the Flask development server
# ============================================================================

if __name__ == "__main__":

    """This block runs only when you execute this file directly (python Crown.py).
    
    It skips if this file is imported as a module (e.g., in a production WSGI server).
    
    Parameters:
    - host="0.0.0.0": Listen on all network interfaces (0.0.0.0 = any IP)
    - port=8000: Bind to port 8000
    - debug=True: Reload the server when code changes (useful for development)
    
    Once running, the API will be available at http://localhost:8000
    """
    app.run(host="0.0.0.0", port=8000, debug=True)



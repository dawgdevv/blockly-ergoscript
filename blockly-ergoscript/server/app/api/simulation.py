"""
Simulation API routes.

Handles eUTXO simulation requests for testing ErgoScript contracts.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

router = APIRouter()


class SimulationRequest(BaseModel):
    """Request model for contract simulation."""
    script: str
    context: Optional[Dict[str, Any]] = None
    inputs: Optional[List[Dict[str, Any]]] = None


class SimulationResponse(BaseModel):
    """Response model for simulation results."""
    success: bool
    result: Optional[str] = None
    error: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


@router.post("/run", response_model=SimulationResponse)
async def run_simulation(request: SimulationRequest):
    """
    Run a simulation of the provided ErgoScript contract.
    
    This endpoint accepts an ErgoScript contract and optional context/inputs,
    then simulates whether the contract would succeed or fail.
    """
    try:
        # TODO: Integrate with actual simulation engine
        # For now, return a mock response
        
        if not request.script or request.script.strip() == "":
            return SimulationResponse(
                success=False,
                error="Empty script provided",
                details={"hint": "Add blocks to generate ErgoScript code first."}
            )
        
        # Mock simulation logic
        has_signature = "proveDlog" in request.script or "pk" in request.script.lower()
        has_timelock = "HEIGHT" in request.script
        
        return SimulationResponse(
            success=True,
            result="Simulation passed. Contract logic is valid.",
            details={
                "has_signature_check": has_signature,
                "has_timelock": has_timelock,
                "estimated_complexity": "low" if len(request.script) < 500 else "medium"
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status")
async def simulation_status():
    """Check if simulation engine is ready."""
    return {"status": "ready", "engine": "mock"}

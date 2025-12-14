"""
Compile API routes.

Handles ErgoScript compilation and validation.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import re

router = APIRouter()


class CompileRequest(BaseModel):
    """Request model for script compilation."""
    script: str
    network: str = "testnet"


class CompileResponse(BaseModel):
    """Response model for compilation results."""
    success: bool
    address: Optional[str] = None
    ergo_tree: Optional[str] = None
    errors: List[str] = []
    warnings: List[str] = []


class ValidateRequest(BaseModel):
    """Request for script validation."""
    script: str


class ValidateResponse(BaseModel):
    """Response for validation."""
    valid: bool
    errors: List[str] = []
    suggestions: List[str] = []


def validate_ergoscript_syntax(script: str) -> tuple[bool, List[str], List[str]]:
    """
    Basic syntax validation for ErgoScript.
    
    Returns: (is_valid, errors, suggestions)
    """
    errors = []
    suggestions = []
    
    # Check for balanced braces
    open_braces = script.count('{')
    close_braces = script.count('}')
    if open_braces != close_braces:
        errors.append(f"Unbalanced braces: {open_braces} opening, {close_braces} closing")
    
    # Check for balanced parentheses
    open_parens = script.count('(')
    close_parens = script.count(')')
    if open_parens != close_parens:
        errors.append(f"Unbalanced parentheses: {open_parens} opening, {close_parens} closing")
    
    # Check for common patterns
    if "sigmaProp" not in script and "proveDlog" not in script:
        suggestions.append("Consider wrapping your condition in sigmaProp() for a valid spending condition")
    
    # Check for undefined variables (basic check)
    val_declarations = re.findall(r'\bval\s+(\w+)\s*=', script)
    used_variables = re.findall(r'\b([a-z][a-zA-Z0-9]*)\b', script)
    
    # Filter out keywords and common functions
    keywords = {'val', 'if', 'else', 'true', 'false', 'sigmaProp', 'proveDlog', 'atLeast', 'HEIGHT', 'SELF', 'INPUTS', 'OUTPUTS', 'get', 'isDefined', 'getOrElse'}
    
    is_valid = len(errors) == 0
    return is_valid, errors, suggestions


@router.post("/validate", response_model=ValidateResponse)
async def validate_script(request: ValidateRequest):
    """
    Validate ErgoScript syntax without compiling.
    
    Performs basic syntax checks and provides suggestions.
    """
    if not request.script or not request.script.strip():
        return ValidateResponse(
            valid=False,
            errors=["Empty script provided"]
        )
    
    is_valid, errors, suggestions = validate_ergoscript_syntax(request.script)
    
    return ValidateResponse(
        valid=is_valid,
        errors=errors,
        suggestions=suggestions
    )


@router.post("/compile", response_model=CompileResponse)
async def compile_script(request: CompileRequest):
    """
    Compile ErgoScript to ErgoTree and generate contract address.
    
    Note: Full compilation requires Ergo Appkit integration.
    This endpoint currently performs validation only.
    """
    # First validate
    is_valid, errors, suggestions = validate_ergoscript_syntax(request.script)
    
    if not is_valid:
        return CompileResponse(
            success=False,
            errors=errors,
            warnings=suggestions
        )
    
    # TODO: Integrate with Ergo Appkit for actual compilation
    # For now, return a mock response
    return CompileResponse(
        success=True,
        address=f"{'3W' if request.network == 'testnet' else '9f'}xxxxxxxxxxxxxxxxx",
        ergo_tree="[mock_ergo_tree]",
        warnings=["Full compilation requires Appkit integration"] + suggestions
    )


@router.get("/status")
async def compile_status():
    """Check compiler service status."""
    return {
        "status": "ready",
        "compiler": "mock",
        "appkit_available": False
    }

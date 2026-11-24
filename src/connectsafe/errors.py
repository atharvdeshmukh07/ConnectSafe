"""Domain exceptions for ConnectSafe."""

from __future__ import annotations


class ConnectSafeError(Exception):
    """Base exception for all domain errors."""


class DataValidationError(ConnectSafeError):
    """Raised when data fails schema or integrity constraints."""


class LeakageError(ConnectSafeError):
    """Raised when temporal or target leakage is detected."""


class ModelPredictionError(ConnectSafeError):
    """Raised when quantile interpolation or inversion fails."""


class RAGRetrievalError(ConnectSafeError):
    """Raised when retrieval or citation verification fails."""


class AgentStepLimitError(ConnectSafeError):
    """Raised when agent tool-loop exceeds maximum allowed steps."""

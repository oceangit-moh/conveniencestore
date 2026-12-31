package com.example.store.dto;

import jakarta.validation.constraints.Min;

public record StockUpdateRequest(@Min(0) int quantity) {
}

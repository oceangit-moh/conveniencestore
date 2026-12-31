package com.example.store.dto;

import jakarta.validation.constraints.Min;

public record StockReceiptRequest(@Min(1) int quantity) {
}

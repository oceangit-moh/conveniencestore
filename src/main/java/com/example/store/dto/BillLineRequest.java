package com.example.store.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record BillLineRequest(
        @NotNull @Positive Long productId,
        @Min(1) int quantity
) {
}

package com.example.store.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record BillRequest(@NotEmpty List<@Valid BillLineRequest> items) {
}

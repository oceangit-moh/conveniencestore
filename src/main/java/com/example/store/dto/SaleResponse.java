package com.example.store.dto;

import com.example.store.model.Sale;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record SaleResponse(
        Long id,
        LocalDateTime createdAt,
        List<SaleItemResponse> items,
        BigDecimal subtotal,
        BigDecimal tax,
        BigDecimal total
) {
    public static SaleResponse from(Sale sale) {
        return new SaleResponse(
                sale.getId(),
                sale.getCreatedAt(),
                sale.getItems().stream().map(SaleItemResponse::from).toList(),
                sale.getSubtotal(),
                sale.getTax(),
                sale.getTotal());
    }
}

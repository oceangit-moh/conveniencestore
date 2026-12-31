package com.example.store.dto;

import com.example.store.model.SaleItem;
import java.math.BigDecimal;

public record SaleItemResponse(String productName, BigDecimal unitPrice, int quantity, BigDecimal lineTotal) {
    public static SaleItemResponse from(SaleItem item) {
        return new SaleItemResponse(item.getProductName(), item.getUnitPrice(), item.getQuantity(), item.getLineTotal());
    }
}

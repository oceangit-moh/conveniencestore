package com.example.store.dto;

import com.example.store.model.Product;
import java.math.BigDecimal;

public record ProductResponse(Long id, String name, BigDecimal price, int quantity) {
    public static ProductResponse from(Product product) {
        return new ProductResponse(product.getId(), product.getName(), product.getPrice(), product.getQuantity());
    }
}

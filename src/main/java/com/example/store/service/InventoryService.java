package com.example.store.service;

import com.example.store.dto.ProductResponse;
import com.example.store.dto.StockReceiptRequest;
import com.example.store.dto.StockUpdateRequest;
import com.example.store.exception.ResourceNotFoundException;
import com.example.store.model.Product;
import com.example.store.repository.ProductRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {
    private static final int LOW_STOCK_THRESHOLD = 10;

    private final ProductRepository productRepository;

    public InventoryService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional
    public ProductResponse updateStock(Long productId, StockUpdateRequest request) {
        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product " + productId + " was not found."));
        product.setQuantity(request.quantity());
        return ProductResponse.from(product);
    }

    @Transactional
    public ProductResponse receiveStock(Long productId, StockReceiptRequest request) {
        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product " + productId + " was not found."));
        if (product.getQuantity() > Integer.MAX_VALUE - request.quantity()) {
            throw new IllegalArgumentException("Stock quantity exceeds the supported limit.");
        }
        product.setQuantity(product.getQuantity() + request.quantity());
        return ProductResponse.from(product);
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> findLowStock() {
        return productRepository.findByQuantityLessThan(LOW_STOCK_THRESHOLD)
                .stream().map(ProductResponse::from).toList();
    }
}

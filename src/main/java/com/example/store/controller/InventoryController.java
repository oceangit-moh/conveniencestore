package com.example.store.controller;

import com.example.store.dto.ProductResponse;
import com.example.store.dto.StockReceiptRequest;
import com.example.store.dto.StockUpdateRequest;
import com.example.store.service.InventoryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @PutMapping("/{productId}")
    public ProductResponse updateStock(
            @PathVariable Long productId,
            @Valid @RequestBody StockUpdateRequest request) {
        return inventoryService.updateStock(productId, request);
    }

    @PostMapping("/{productId}/receive")
    public ProductResponse receiveStock(
            @PathVariable Long productId,
            @Valid @RequestBody StockReceiptRequest request) {
        return inventoryService.receiveStock(productId, request);
    }

    @GetMapping("/low-stock")
    public List<ProductResponse> lowStock() {
        return inventoryService.findLowStock();
    }
}

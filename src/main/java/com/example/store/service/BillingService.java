package com.example.store.service;

import com.example.store.dto.BillLineRequest;
import com.example.store.dto.BillRequest;
import com.example.store.dto.SaleResponse;
import com.example.store.exception.ResourceNotFoundException;
import com.example.store.model.Product;
import com.example.store.model.Sale;
import com.example.store.model.SaleItem;
import com.example.store.repository.ProductRepository;
import com.example.store.repository.SaleRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BillingService {
    private static final BigDecimal TAX_RATE = new BigDecimal("0.0825");

    private final ProductRepository productRepository;
    private final SaleRepository saleRepository;

    public BillingService(ProductRepository productRepository, SaleRepository saleRepository) {
        this.productRepository = productRepository;
        this.saleRepository = saleRepository;
    }

    @Transactional
    public SaleResponse createBill(BillRequest request) {
        Map<Long, Integer> quantitiesByProduct = new TreeMap<>();
        for (BillLineRequest item : request.items()) {
            quantitiesByProduct.merge(item.productId(), item.quantity(), Math::addExact);
        }

        List<SaleItem> saleItems = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> entry : quantitiesByProduct.entrySet()) {
            Product product = productRepository.findByIdForUpdate(entry.getKey())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Product " + entry.getKey() + " was not found."));
            int quantity = entry.getValue();
            if (product.getQuantity() < quantity) {
                throw new IllegalStateException("Insufficient stock for product " + product.getName()
                        + ": requested " + quantity + ", available " + product.getQuantity() + ".");
            }

            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(quantity))
                    .setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(lineTotal);
            product.setQuantity(product.getQuantity() - quantity);
            saleItems.add(new SaleItem(product.getName(), product.getPrice(), quantity, lineTotal));
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal tax = subtotal.multiply(TAX_RATE).setScale(2, RoundingMode.HALF_UP);
        Sale sale = new Sale(LocalDateTime.now(), subtotal, tax, subtotal.add(tax));
        for (SaleItem item : saleItems) {
            sale.addItem(item);
        }
        return SaleResponse.from(saleRepository.save(sale));
    }
}

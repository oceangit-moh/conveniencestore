package com.example.store.service;

import com.example.store.dto.SaleResponse;
import com.example.store.repository.SaleRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SalesService {
    private final SaleRepository saleRepository;

    public SalesService(SaleRepository saleRepository) {
        this.saleRepository = saleRepository;
    }

    @Transactional(readOnly = true)
    public List<SaleResponse> history() {
        return saleRepository.findAll().stream().map(SaleResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public BigDecimal dailyRevenue(LocalDate date) {
        return saleRepository.sumRevenueBetween(date.atStartOfDay(), date.plusDays(1).atStartOfDay());
    }
}

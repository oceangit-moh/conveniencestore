package com.example.store;

import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.store.model.Product;
import com.example.store.repository.ProductRepository;
import com.example.store.repository.SaleRepository;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class BillingIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private SaleRepository saleRepository;

    private Product product;

    @BeforeEach
    void setUp() {
        saleRepository.deleteAll();
        productRepository.deleteAll();
        product = productRepository.save(new Product("Coffee", new BigDecimal("2.50"), 3));
    }

    @Test
    void createsBillAndDeductsStock() throws Exception {
        mockMvc.perform(post("/api/bills")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"items":[{"productId":%d,"quantity":2}]}
                                """.formatted(product.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subtotal", is(5.0)))
                .andExpect(jsonPath("$.tax", is(0.41)))
                .andExpect(jsonPath("$.total", is(5.41)))
                .andExpect(jsonPath("$.items[0].quantity", is(2)));

        assertEquals(1, productRepository.findById(product.getId()).orElseThrow().getQuantity());
        assertEquals(1, saleRepository.count());
    }

    @Test
    void rejectsCombinedQuantitiesThatExceedStockWithoutSavingSale() throws Exception {
        Product scarceProduct = productRepository.save(new Product("Limited", new BigDecimal("1.00"), 1));

        mockMvc.perform(post("/api/bills")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"items":[
                                  {"productId":%d,"quantity":1},
                                  {"productId":%d,"quantity":1},
                                  {"productId":%d,"quantity":2}
                                ]}
                                """.formatted(product.getId(), product.getId(), scarceProduct.getId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Insufficient stock for product Limited: requested 2, available 1."));

        assertEquals(3, productRepository.findById(product.getId()).orElseThrow().getQuantity());
        assertEquals(1, productRepository.findById(scarceProduct.getId()).orElseThrow().getQuantity());
        assertEquals(0, saleRepository.count());
    }

    @Test
    void receivingStockAddsUnitsToCurrentInventory() throws Exception {
        mockMvc.perform(post("/api/inventory/{productId}/receive", product.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"quantity":5}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity", is(8)));

        assertEquals(8, productRepository.findById(product.getId()).orElseThrow().getQuantity());
    }

    @Test
    void receivingStockRequiresAtLeastOneUnit() throws Exception {
        mockMvc.perform(post("/api/inventory/{productId}/receive", product.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"quantity":0}
                                """))
                .andExpect(status().isBadRequest());

        assertEquals(3, productRepository.findById(product.getId()).orElseThrow().getQuantity());
    }

    @Test
    void allowsTheConfiguredAngularOriginToCallTheApi() throws Exception {
        mockMvc.perform(get("/api/products").header("Origin", "http://localhost:4200"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:4200"));
    }
}

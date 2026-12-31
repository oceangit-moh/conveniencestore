package com.example.store.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    @Bean
    OpenAPI convenienceStoreOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Convenience Store API")
                .version("1.0.0")
                .description("Manage products, inventory, bills, and sales."));
    }
}

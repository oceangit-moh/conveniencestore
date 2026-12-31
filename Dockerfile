FROM maven:3.9-eclipse-temurin-17 AS application-build
WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN mvn --batch-mode --no-transfer-progress clean verify

FROM eclipse-temurin:17-jre AS runtime
WORKDIR /app
COPY --from=application-build --chown=10001:10001 /workspace/target/convenience_store_api-1.0.0.jar /app/app.jar
EXPOSE 8080
USER 10001:10001
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

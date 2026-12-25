FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app

COPY .mvn/ .mvn/
COPY mvnw pom.xml lombok.config ./
RUN ./mvnw --batch-mode --no-transfer-progress dependency:go-offline

COPY src/ src/
RUN ./mvnw --batch-mode --no-transfer-progress package -DskipTests

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app

ADD --chmod=644 https://github.com/grafana/grafana-opentelemetry-java/releases/download/v2.34.0.2/grafana-opentelemetry-java.jar grafana-opentelemetry-java.jar
COPY --from=build /app/target/gemumasuta-*.jar app.jar

# Set to true together with the OTEL_EXPORTER_OTLP_* variables to send telemetry to Grafana.
ENV OTEL_JAVAAGENT_ENABLED=false

EXPOSE 8080

ENTRYPOINT ["java", \
    "-javaagent:grafana-opentelemetry-java.jar", \
    "-XX:+UseZGC", \
    "-XX:+UseStringDeduplication", \
    "-XX:+ExitOnOutOfMemoryError", \
    "-XX:-OmitStackTraceInFastThrow", \
    "-XX:+UseCompactObjectHeaders", \
    "-Djava.awt.headless=true", \
    "-Duser.country=CH", \
    "-Duser.language=en", \
    "-Duser.timezone=Europe/Zurich", \
    "-jar", "app.jar", \
    "--spring.profiles.active=production"]

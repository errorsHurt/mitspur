FROM docker.io/library/node:24-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci --no-fund
COPY frontend/ ./
RUN npm run build

FROM docker.io/library/maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /build
COPY backend/pom.xml .
COPY backend/src ./src
COPY --from=frontend /build/dist/mitspur/browser/ ./src/main/resources/META-INF/resources/
RUN mvn -B -ntp verify

FROM docker.io/library/eclipse-temurin:21-jre-alpine
RUN apk upgrade --no-cache
ARG REVISION=local
ARG SCHEMA_HASH=unapproved
LABEL org.opencontainers.image.source="https://github.com/errorsHurt/mitspur" \
      org.opencontainers.image.revision="$REVISION" \
      de.mitspur.schema="$SCHEMA_HASH"
WORKDIR /app
COPY --from=backend --chown=10001:10001 /build/target/quarkus-app/ ./
USER 10001:10001
ENV JAVA_TOOL_OPTIONS="-Xms32m -Xmx224m -XX:MaxMetaspaceSize=112m -XX:ActiveProcessorCount=2 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/api/health || exit 1
CMD ["java", "-jar", "quarkus-run.jar"]

FROM docker.io/library/node:24-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY frontend/ ./
RUN npm run build

FROM docker.io/library/maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /build
COPY backend/pom.xml .
COPY backend/src ./src
COPY --from=frontend /build/dist/mitspur/browser/ ./src/main/resources/META-INF/resources/
RUN mvn -B package

FROM docker.io/library/eclipse-temurin:21-jre
WORKDIR /app
COPY --from=backend /build/target/quarkus-app/ ./
USER 10001:10001
EXPOSE 8080
CMD ["java", "-jar", "quarkus-run.jar"]

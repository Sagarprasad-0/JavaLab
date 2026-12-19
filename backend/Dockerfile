FROM maven:3.9-eclipse-temurin-25-noble AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B -DskipTests package

# A full JDK (not a JRE) is required at runtime: JShell + the `java` launcher run user code.
FROM eclipse-temurin:25-jdk
WORKDIR /app
COPY --from=build /build/target/javalab-backend-1.0.0.jar app.jar
ENV WORKSPACE_DIR=/data/workspaces DB_PATH=/data/javalab.db
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]

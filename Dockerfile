FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY unes-main/src ./src
COPY unes-main/lib ./lib
RUN javac -encoding UTF-8 -cp "lib/*" -d out $(find src -name "*.java" ! -name module-info.java)

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/out ./out
COPY unes-main/lib ./lib
COPY unes-main/web ./web
COPY unes-main/banco ./banco
CMD ["java", "-cp", "out:lib/*", "br.com.unes.api.ServidorApi"]

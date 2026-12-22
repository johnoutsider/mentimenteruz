FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Enaee.Live/Enaee.Live.csproj Enaee.Live/
RUN dotnet restore Enaee.Live/Enaee.Live.csproj
COPY Enaee.Live/ Enaee.Live/
RUN dotnet publish Enaee.Live/Enaee.Live.csproj -c Release -o /out --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
# PowerPoint fayllarini PDF ga o'girish uchun (muharrirda .pptx yuklash).
RUN apt-get update \
    && apt-get install -y --no-install-recommends libreoffice-impress fonts-liberation2 fonts-dejavu-core fonts-noto-core fonts-crosextra-carlito \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_RUNNING_IN_CONTAINER=true
COPY --from=build /out .
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "Enaee.Live.dll"]

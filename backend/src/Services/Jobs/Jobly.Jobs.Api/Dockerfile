FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/NuGet.Config ./NuGet.Config
COPY backend/packages/ ./packages/
COPY backend/src/Services/Jobs/Jobly.Jobs.Api/*.csproj ./
RUN dotnet restore Jobly.Jobs.Api.csproj --configfile NuGet.Config
COPY backend/src/Services/Jobs/Jobly.Jobs.Api/ ./
RUN dotnet publish Jobly.Jobs.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Jobly.Jobs.Api.dll"]

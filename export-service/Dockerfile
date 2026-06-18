FROM golang:1.21-alpine AS builder

WORKDIR /app

COPY go.mod ./

RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -o /export-service .

FROM alpine:latest

RUN apk --no-cache add ttf-dejavu ttf-droid ttf-freefont ttf-liberation

COPY --from=builder /export-service /usr/local/bin/export-service

EXPOSE 8080

CMD ["export-service"]

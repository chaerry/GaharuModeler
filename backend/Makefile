MVN ?= mvn
JAVA ?= java
JAVA_OPTS ?=

.DEFAULT_GOAL := help
.PHONY: help dev test build run clean

help:
	@printf "Backend commands:\n"
	@printf "  make dev    Start Quarkus in development mode\n"
	@printf "  make test   Run the test suite\n"
	@printf "  make build  Package the backend\n"
	@printf "  make run    Run the packaged backend\n"
	@printf "  make clean  Remove generated build files\n"

dev:
	$(MVN) quarkus:dev

test:
	$(MVN) test

build:
	$(MVN) package

run: build
	$(JAVA) $(JAVA_OPTS) -jar target/quarkus-app/quarkus-run.jar

clean:
	$(MVN) clean

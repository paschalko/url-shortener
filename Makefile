.PHONY: install up down test

install:
	cd client && npm install
	cd server && npm install

up:
	docker compose up --build

down:
	docker compose down

test:
	docker compose exec backend npm test
	docker compose exec frontend npm test
	docker compose exec backend npm run test:smoke

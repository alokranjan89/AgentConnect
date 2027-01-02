import "./setup"
import app from "../src/app"
import { initializeAuth } from "../src/config/auth"
import { connectProducer } from "../src/events/producer"
import { startKafkaConsumer } from "../src/events/consumer"
import { startOutboxWorker } from "../src/events/outbox.worker"

async function start(){
 await initializeAuth()
 await connectProducer()
 startKafkaConsumer()
 startOutboxWorker()
 app.listen(5057,"127.0.0.1")
}
void start()

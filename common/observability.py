
import logging
import os
import sys

from pythonjsonlogger.json import JsonFormatter

from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter

from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.requests import RequestsInstrumentor


class TraceContextFilter(logging.Filter):
    """Attach trace and span IDs to application logs."""

    def filter(self, record):
        span_context = trace.get_current_span().get_span_context()

        if span_context.is_valid:
            record.trace_id = format(span_context.trace_id, "032x")
            record.span_id = format(span_context.span_id, "016x")
        else:
            record.trace_id = None
            record.span_id = None

        return True


def setup_logging(service_name):
    logger = logging.getLogger()

    logger.setLevel(logging.INFO)

    handler = logging.StreamHandler(sys.stdout)

    formatter = JsonFormatter(
        "%(asctime)s %(levelname)s %(name)s %(message)s "
        "%(service)s %(trace_id)s %(span_id)s"
    )

    handler.setFormatter(formatter)
    handler.addFilter(TraceContextFilter())

    logger.handlers.clear()
    logger.addHandler(handler)

    # Make service name available to every log record.
    old_factory = logging.getLogRecordFactory()

    def record_factory(*args, **kwargs):
        record = old_factory(*args, **kwargs)
        record.service = service_name
        return record

    logging.setLogRecordFactory(record_factory)


def setup_tracing(service_name, app):
    resource = Resource.create({
        "service.name": service_name
    })

    provider = TracerProvider(resource=resource)

    # Export traces only when a Collector endpoint is configured.
    endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")

    if endpoint:
        exporter = OTLPSpanExporter(
            endpoint=endpoint,
            insecure=True
        )

        provider.add_span_processor(
            BatchSpanProcessor(exporter)
        )

    trace.set_tracer_provider(provider)

    FastAPIInstrumentor.instrument_app(app)

    RequestsInstrumentor().instrument()


def setup_observability(service_name, app):
    setup_logging(service_name)
    setup_tracing(service_name, app)

    logging.getLogger(__name__).info(
        "Observability initialized"
    )


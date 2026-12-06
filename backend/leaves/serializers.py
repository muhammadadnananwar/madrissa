from rest_framework import serializers

from core.serializers import LabeledModelSerializer

from .models import LeaveRequest, LeaveType


class LeaveTypeSerializer(LabeledModelSerializer):
    class Meta:
        model = LeaveType
        fields = "__all__"


class LeaveRequestSerializer(LabeledModelSerializer):
    days = serializers.FloatField(read_only=True)
    requested_days = serializers.FloatField(read_only=True)
    is_partial = serializers.BooleanField(read_only=True)

    class Meta:
        model = LeaveRequest
        fields = "__all__"
        read_only_fields = ["status", "reviewed_by", "reviewed_at", "review_remarks"]
        # defaults to the requester; parents / HR choose the person
        extra_kwargs = {"user": {"required": False}}

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "End date must be after start date."})
        return attrs


class ReviewSerializer(serializers.Serializer):
    remarks = serializers.CharField(required=False, allow_blank=True, default="")


class ApproveSerializer(serializers.Serializer):
    """Approve all of a leave request, or only some consecutive days of it.

    Send ``approved_start`` + ``approved_end`` (dates inside the request), or ``approved_days`` (counted from
    ``approved_start``, default the first requested day). Nothing sent = approve the whole request."""
    remarks = serializers.CharField(required=False, allow_blank=True, default="")
    approved_start = serializers.DateField(required=False)
    approved_end = serializers.DateField(required=False)
    approved_days = serializers.IntegerField(required=False, min_value=1)

    def to_internal_value(self, data):
        # forms send "" for fields left empty: treat them as not given
        return super().to_internal_value({k: v for k, v in data.items() if v not in ("", None)})

    def resolve(self, leave):
        from datetime import timedelta
        d = self.validated_data
        start = d.get("approved_start") or leave.start_date
        if d.get("approved_end"):
            end = d["approved_end"]
        elif d.get("approved_days"):
            end = start + timedelta(days=d["approved_days"] - 1)
        else:
            end = leave.end_date if start == leave.start_date else start
        if leave.half_day and (start, end) != (leave.start_date, leave.end_date):
            raise serializers.ValidationError({"approved_days": "A half-day leave can only be approved as requested."})
        if not (leave.start_date <= start <= end <= leave.end_date):
            raise serializers.ValidationError({"approved_days": f"Approved days must be within the requested dates "
                                               f"({leave.start_date:%d %b} – {leave.end_date:%d %b %Y})."})
        return start, end

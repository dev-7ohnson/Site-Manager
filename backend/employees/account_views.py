from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError

from django.shortcuts import get_object_or_404
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework import status

from companies.models import Company, CompanyMember
from .models import Employee

from django.db import transaction
from rest_framework.permissions import AllowAny
from rest_framework.exceptions import ValidationError, PermissionDenied

User = get_user_model()

MANAGEMENT_ROLES = ["OWNER", "EMPLOYER", "MANAGER"]


class EmployeeCreateAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        employee = get_object_or_404(
            Employee.objects.select_related("company", "membership"),
            pk=pk
        )

        # Only management members of this employee's company can create accounts.
        has_management_access = CompanyMember.objects.filter(
            user=request.user,
            company=employee.company,
            role__in=MANAGEMENT_ROLES
        ).exists()

        if not has_management_access:
            raise PermissionDenied(
                "You do not have permission to create accounts for this company."
            )

        if employee.membership_id:
            raise ValidationError(
                {"account": "This employee already has a linked account."}
            )

        username = str(request.data.get("username", "")).strip()

        if not username:
            raise ValidationError(
                {"username": "A username is required."}
            )

        if User.objects.filter(username__iexact=username).exists():
            raise ValidationError(
                {"username": "This username is already taken."}
            )

        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=getattr(employee, "email", "") or "",
                password=None,
                is_active=False
            )

            membership = CompanyMember.objects.create(
                user=user,
                company=employee.company,
                role="EMPLOYEE"
            )

            employee.membership = membership
            employee.save(update_fields=["membership"])

            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)

        # The frontend will use this path to let the employee set a password.
        setup_path = f"/set-password/{uid}/{token}"

        return Response(
            {
                "message": "Employee account created successfully.",
                "username": user.username,
                "employee": employee.full_name,
                "setup_path": setup_path,
                "account_status": "Awaiting password setup"
            },
            status=status.HTTP_201_CREATED
        )


class EmployeeActivateAccountView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        password = request.data.get("password")

        if not uid or not token or not password:
            raise ValidationError(
                "UID, token and password are required."
            )

        try:
            user_id = urlsafe_base64_decode(uid).decode()
            user = User.objects.get(pk=user_id)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise ValidationError(
                {"account": "Invalid or expired account setup link."}
            )

        if user.is_active:
            raise ValidationError(
                {"account": "This account has already been activated."}
            )

        if not default_token_generator.check_token(user, token):
            raise ValidationError(
                {"account": "Invalid or expired account setup link."}
            )

        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            raise ValidationError({"password": list(exc.messages)})

        user.set_password(password)
        user.is_active = True
        user.save(update_fields=["password", "is_active"])

        return Response(
            {
                "message": "Your account has been activated. You can now sign in.",
                "username": user.username
            },
            status=status.HTTP_200_OK
        )

class EmployeeSelfRegistrationView(APIView):
        permission_classes = [AllowAny]
        authentication_classes = []

        def post(self, request):
            company_id = request.data.get("company_id")
            employee_number = str(
                request.data.get("employee_number", "")
            ).strip()

            phone = str(request.data.get("phone", "")).strip()
            username = str(request.data.get("username", "")).strip()
            password = request.data.get("password", "")

            if not all([
                company_id,
                employee_number,
                phone,
                username,
                password
            ]):
                raise ValidationError(
                    "All registration fields are required."
                )

            def normalize_phone(value):
                return "".join(
                    character for character in str(value)
                    if character.isdigit()
                )

            with transaction.atomic():
                employee = Employee.objects.select_for_update().filter(
                    company_id=company_id,
                    employee_number=employee_number
                ).first()

                if not employee:
                    raise ValidationError(
                        "Employee number not found for this company."
                    )

                if normalize_phone(employee.phone) != normalize_phone(phone):
                    raise ValidationError(
                        "The phone number does not match company records."
                    )

                if employee.membership_id:
                    raise ValidationError(
                        "This employee already has an account."
                    )

                if User.objects.filter(
                        username__iexact=username
                ).exists():
                    raise ValidationError(
                        "This username is already taken."
                    )
                try:
                    validate_password(password)
                except DjangoValidationError as exc:
                    raise ValidationError({
                        "password": exc.messages
                    })

                user = User.objects.create_user(
                    username=username,
                    password=password,
                    is_active=False
                )

                membership = CompanyMember.objects.create(
                    user=user,
                    company=employee.company,
                    role="EMPLOYEE"
                )

                employee.membership = membership
                employee.save(update_fields=["membership"])

            return Response(
                {
                    "message": (
                        "Registration successful. "
                        "Your account is awaiting employer approval."
                    ),
                    "username": username,
                    "status": "PENDING"
                },
                status=status.HTTP_201_CREATED
            )

class PendingEmployeeRegistrationsView(APIView):
        permission_classes = [IsAuthenticated]

        def get(self, request):
            company_ids = CompanyMember.objects.filter(
                user=request.user,
                role__in=MANAGEMENT_ROLES
            ).values_list("company_id", flat=True)

            employees = Employee.objects.filter(
                company_id__in=company_ids,
                membership__user__is_active=False
            ).select_related(
                "company",
                "membership__user"
            )

            data = []

            for employee in employees:
                user = employee.membership.user

                if not user.has_usable_password():
                    continue

                data.append({
                    "id": employee.id,
                    "employee_number": employee.employee_number,
                    "name": employee.full_name,
                    "phone": employee.phone,
                    "company": employee.company.name,
                    "username": user.username,
                })

            return Response(data)


class ApproveEmployeeRegistrationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        with transaction.atomic():
            employee = get_object_or_404(
                Employee.objects.select_for_update().select_related(
                    "company",
                    "membership__user"
                ),
                pk=pk
            )

            has_access = CompanyMember.objects.filter(
                user=request.user,
                company=employee.company,
                role__in=MANAGEMENT_ROLES
            ).exists()

            if not has_access:
                raise PermissionDenied(
                    "You cannot approve employees for this company."
                )

            if not employee.membership_id:
                raise ValidationError(
                    "This employee has no registration to approve."
                )

            user = employee.membership.user

            if not user.has_usable_password():
                raise ValidationError(
                    "The employee has not completed password setup."
                )

            if user.is_active:
                raise ValidationError(
                    "This employee account is already active."
                )

            user.is_active = True
            user.save(update_fields=["is_active"])

        return Response({
            "message": "Employee account approved successfully.",
            "username": user.username,
            "status": "APPROVED"
        })

class RegistrationCompanyListView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        companies = Company.objects.all().order_by("name")

        return Response([
            {
                "id": company.id,
                "name": company.name
            }
            for company in companies
        ])

class ActivateEmployeeLoginView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        employee = get_object_or_404(
            Employee.objects.select_for_update().select_related("company"),
            pk=pk
        )

        # Only company management can activate employee accounts.
        manager = CompanyMember.objects.filter(
            user=request.user,
            company=employee.company,
            role__in=["OWNER", "EMPLOYER", "MANAGER"]
        ).first()

        if not manager:
            raise PermissionDenied(
                "You do not have permission to activate employee accounts."
            )

        employee_number = employee.employee_number.strip()
        phone = employee.phone.strip()

        if not employee_number:
            raise ValidationError("Employee number is missing.")

        if not phone:
            raise ValidationError("Employee phone number is missing.")

        # Employee number must be unique as a system username.
        membership = getattr(employee, "membership", None)

        existing_user = User.objects.filter(
            username=employee_number
        ).first()

        if existing_user and (
            membership is None or existing_user.pk != membership.user_id
        ):
            raise ValidationError(
                "This employee number is already being used as a username."
            )

        # If the employee already has a pending account, activate it.
        if membership:
            if membership.role != "EMPLOYEE":
                raise ValidationError(
                    "This employee is linked to an account with an invalid role."
                )

            user = membership.user

            if user.is_active:
                return Response({
                    "message": "This employee login is already active.",
                    "username": user.username,
                    "status": "ACTIVE"
                })

            user.username = employee_number
            user.set_password(phone)
            user.is_active = True
            user.save()

        else:
            # Create a new employee login.
            user = User.objects.create_user(
                username=employee_number,
                password=phone,
                is_active=True
            )

            membership = CompanyMember.objects.create(
                user=user,
                company=employee.company,
                role="EMPLOYEE"
            )

            employee.membership = membership
            employee.save(update_fields=["membership"])

        return Response({
            "message": "Employee login activated successfully.",
            "employee_name": employee.full_name,
            "username": employee_number,
            "status": "ACTIVE"
        }, status=status.HTTP_201_CREATED)

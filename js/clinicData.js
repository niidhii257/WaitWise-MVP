
/**
 * SevaMeds - Clinic Data
 * Fetches clinic and current queue information from Supabase.
 */

(function () {
  "use strict";

  async function fetchClinics() {
    const result = window.SevaMedsSupabase.getClient();

    if (result.error || !result.client) {
      throw result.error || new Error("Supabase client unavailable.");
    }

    const supabase = result.client;

    // Fetch clinic information
    const { data: clinics, error: clinicError } = await supabase
      .from("clinics")
      .select("id, name, locality, is_demo");

    if (clinicError) throw clinicError;

    // Fetch current queue information
    const { data: queues, error: queueError } = await supabase
      .from("clinic_queue_current")
      .select("clinic_id, wait_minutes, queue_status, note, updated_at");

    if (queueError) throw queueError;

    // Match each clinic with its queue information
    return clinics.map((clinic) => {
      const queue = (queues || [])
        .filter((item) => item.clinic_id === clinic.id)
        .sort((a, b) =>
          new Date(b.updated_at || 0) - new Date(a.updated_at || 0)
        )[0];

      return {
        id: clinic.id,
        name: clinic.name,
        locality: clinic.locality || "",
        address: clinic.locality || "Address not provided",
        isDemo: clinic.is_demo,

        estimatedWaitTime:
          queue && queue.wait_minutes != null
            ? `${queue.wait_minutes} minutes`
            : "Not available",

        queueStatus: queue?.queue_status || "Not available",
        note: queue?.note || "",
        lastUpdated: queue?.updated_at || "Not available",

timings: "Contact clinic for timings",
doctorAvailability: "Contact clinic for doctor availability",
patientsAhead: "Not available",
arrivalInstructions: queue?.note || "Please contact the clinic before visiting.",
checkInInstructions: "Please confirm check-in instructions with the clinic."

  };
});
  }

  window.SevaMedsClinicData = {
    fetchClinics: fetchClinics
  };
})();
